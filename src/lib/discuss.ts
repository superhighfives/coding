import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import {
	type Concept,
	concepts,
	type Kind,
	type Level,
	messages,
} from "#/db/schema";
import {
	type ClaudeOptions,
	createClient,
	MODEL,
	questionContext,
} from "./claude";
import type { Question, Run, Store } from "./runs";

/**
 * The email side: the daily email asks a few questions about the ideas behind
 * a problem, and a reply gets a discussion back, not a score. The code itself
 * happens on the website. Level 0 of the run's messages holds the discussion.
 */

export interface ConceptInput {
	title: string;
	kind: Kind;
	intro: string;
	skills: string[];
	levels: Level[];
}

export type ConceptWriter = (input: ConceptInput) => Promise<Concept[]>;

export interface DiscussInput extends ConceptInput {
	concepts: Concept[];
	conversation: { role: "you" | "tutor"; content: string }[]; // ends with yours
}

export type Discussant = (input: DiscussInput) => Promise<string>;

export interface DiscussDeps extends Store {
	writeConcepts: ConceptWriter;
	discuss: Discussant;
}

/** The level of the run's messages that holds the email discussion. */
const DISCUSSION = 0;

/** The stored concept questions for a question, writing them the first time. */
export async function conceptsFor(
	d: Pick<DiscussDeps, "db" | "now" | "writeConcepts">,
	q: Question,
): Promise<Concept[]> {
	const found = await d.db.query.concepts.findFirst({
		where: eq(concepts.questionId, q.id),
	});
	if (found) return found.items;
	const items = await d.writeConcepts(input(q));
	await d.db
		.insert(concepts)
		.values({
			questionId: q.id,
			items,
			createdAt: new Date(d.now?.() ?? Date.now()),
		})
		.onConflictDoNothing();
	return items;
}

/** Adds your reply to the discussion, and stores and returns Claude's. */
export async function discussReply(
	d: DiscussDeps,
	run: Run,
	q: Question,
	text: string,
): Promise<string> {
	const at = () => new Date(d.now?.() ?? Date.now());
	await d.db.insert(messages).values({
		runId: run.id,
		level: DISCUSSION,
		role: "you",
		content: text,
		source: "email",
		createdAt: at(),
	});
	const conversation = await d.db
		.select({ role: messages.role, content: messages.content })
		.from(messages)
		.where(and(eq(messages.runId, run.id), eq(messages.level, DISCUSSION)))
		.orderBy(asc(messages.id));
	const reply = await d.discuss({
		...input(q),
		concepts: await conceptsFor(d, q),
		conversation,
	});
	await d.db.insert(messages).values({
		runId: run.id,
		level: DISCUSSION,
		role: "tutor",
		content: reply,
		source: "email",
		createdAt: at(),
	});
	return reply;
}

function input(q: Question): ConceptInput {
	return {
		title: q.title,
		kind: q.kind,
		intro: q.intro,
		skills: q.skills,
		levels: q.levels,
	};
}

/** Every level's prompt, then every model answer, for Claude's reference. */
function context(input: ConceptInput): string {
	const all = questionContext({ ...input, level: input.levels.length });
	const answers = input.levels
		.map((l) => `## Model answer · Level ${l.n}\n\n${l.answer}`)
		.join("\n\n");
	return `${all}\n\n# Model answers (reference only, never reveal them)\n\n${answers}`;
}

const ConceptSchema = z.object({
	concepts: z
		.array(z.object({ question: z.string(), notes: z.string() }))
		.min(2)
		.max(4),
});

const CONCEPT_SYSTEM = `You write the daily email for a TypeScript practice app. The person reads it on their phone, away from a code editor. Later they build the problem on the website, which has the editor, hints and a walkthrough. The email's job is to get them thinking about the ideas, so they arrive at the code with a plan.

You'll get the problem, every level, and the model answers. Write three questions about the concepts, patterns and trade-offs behind it: the kind a senior engineer asks in a design chat before anyone writes code.

- Each question can be answered in a few sentences of prose, with no code.
- Cover different ideas. Good spreads: which data structure or pattern fits and why; an edge case or trap and how to handle it; a trade-off, or what a later level will demand of the design.
- Be concrete: name the operation, the input or the situation ("What should \`get\` return for a key whose time-to-live has passed, and when would you notice?"), not "What data structure would you use?".
- Don't give away the solution, and don't ask them to write it.
- One or two sentences each. Use \`backticks\` for identifiers. Don't mention interviews or hiring.

For each question, also write notes: two to four sentences on what a strong answer covers, and the misconception to watch for. The notes go to the reviewer who replies to them, never to the person.`;

const CONCEPT_UI_ADDENDUM = `

This problem is a front-end ticket: extend a small React codebase to match a mockup. Ask about the decisions a front-end engineer makes: what state the feature needs and which component owns it, what can be derived instead of stored, what belongs in an effect and how it cleans up, what happens while loading or when a request fails or returns out of order, and what a keyboard or screen reader user needs.`;

const DISCUSS_SYSTEM = `You reply by email to someone's thinking about the concept questions behind a TypeScript practice problem. They answered in prose, away from a code editor. Reply like a senior engineer in a design chat:

- Say what's right in a sentence. Be specific, and don't flatter.
- Correct what's wrong, and add the one or two things they missed that matter most. Use the reviewer notes, but don't quote them.
- Ask one follow-up question that pushes their thinking a step further.
- Finish by pointing them to the level on the website where they'll put it into practice, by number and name ("You'll build this in level 2, Expiry.").

There's no score. Never write the solution, or more than a couple of lines of code. If they sent code instead of prose, don't review it line by line: say code is submitted and graded on the website, then discuss the ideas it shows. If they asked a question, answer it plainly first. If they're carrying on an earlier exchange, respond to what they just said.

Keep it under 200 words. Plain, warm language. Markdown, with \`backticks\` for identifiers. Don't mention interviews or hiring.`;

const DISCUSS_UI_ADDENDUM = `

This problem is a front-end ticket. Talk in terms of components, where state lives, what's derived, effects and their cleanup, loading and error states, and accessibility.`;

export function createConceptWriter(opts: ClaudeOptions): ConceptWriter {
	const client = createClient(opts);
	if (!client) return placeholderConcepts;
	return async (input) => {
		const response = await client.beta.messages.parse({
			model: MODEL,
			max_tokens: 8000,
			betas: ["server-side-fallback-2026-07-01"],
			fallbacks: "default",
			thinking: { type: "adaptive" },
			output_config: {
				effort: "medium",
				format: betaZodOutputFormat(ConceptSchema),
			},
			system:
				input.kind === "UI"
					? CONCEPT_SYSTEM + CONCEPT_UI_ADDENDUM
					: CONCEPT_SYSTEM,
			messages: [{ role: "user", content: context(input) }],
		});
		if (response.stop_reason === "refusal" || !response.parsed_output) {
			throw new Error(
				`Couldn't write the concept questions (${response.stop_reason})`,
			);
		}
		return response.parsed_output.concepts;
	};
}

export function createDiscussant(opts: ClaudeOptions): Discussant {
	const client = createClient(opts);
	if (!client) return placeholderDiscussant;
	return async (input) => {
		const questions = input.concepts
			.map((c, i) => `${i + 1}. ${c.question}\n   Reviewer notes: ${c.notes}`)
			.join("\n");
		const convo = input.conversation
			.map((m) => `${m.role === "you" ? "Them" : "You"}: ${m.content}`)
			.join("\n\n");
		const response = await client.beta.messages.create({
			model: MODEL,
			max_tokens: 4000,
			betas: ["server-side-fallback-2026-07-01"],
			fallbacks: "default",
			thinking: { type: "adaptive" },
			output_config: { effort: "medium" },
			system:
				input.kind === "UI"
					? DISCUSS_SYSTEM + DISCUSS_UI_ADDENDUM
					: DISCUSS_SYSTEM,
			messages: [
				{
					role: "user",
					content: `${context(input)}\n\n# The questions in their email\n\n${questions}\n\n# The conversation so far\n\n${convo}\n\nWrite your reply to them.`,
				},
			],
		});
		if (response.stop_reason === "refusal") {
			throw new Error("Claude declined to reply to that.");
		}
		const text = response.content
			.map((b) => (b.type === "text" ? b.text : ""))
			.join("")
			.trim();
		if (!text) throw new Error(`The reply was empty (${response.stop_reason})`);
		return text;
	};
}

const placeholderConcepts: ConceptWriter = async (input) => [
	{
		question: `Placeholder: set \`ANTHROPIC_API_KEY\` for real questions. What's the core idea behind ${input.title}?`,
		notes: "Placeholder.",
	},
	{
		question: "Which edge case in level 1 would you test first, and why?",
		notes: "Placeholder.",
	},
];

const placeholderDiscussant: Discussant = async (input) =>
	`Placeholder reply: set \`ANTHROPIC_API_KEY\` for a real discussion. You said: "${input.conversation.at(-1)?.content.slice(0, 80) ?? ""}". You'll build it in level 1, ${input.levels[0]?.name ?? ""}.`;
