import { and, asc, eq } from "drizzle-orm";
import { messages } from "#/db/schema";
import { type ClaudeOptions, createClient, MODEL } from "./claude";
import { guideFile } from "./guides";
import { context, type Lesson, type LessonInput, READER } from "./lesson";
import type { Question, Run, Store } from "./runs";

/**
 * The email side: the daily email is a lesson on every idea behind a problem,
 * ending in a few questions. A reply gets a discussion back, not a score. The
 * code itself happens on the website. Level 0 of the run's messages holds the
 * discussion.
 */

export interface DiscussInput extends LessonInput {
	lesson: Lesson;
	conversation: { role: "you" | "tutor"; content: string }[]; // ends with yours
}

export type Discussant = (input: DiscussInput) => Promise<string>;

export interface DiscussDeps extends Store {
	discuss: Discussant;
}

/** The level of the run's messages that holds the email discussion. */
const DISCUSSION = 0;

/** The question's lesson, from its file in questions/guides/. */
export async function lessonFor(q: { id: string }): Promise<Lesson> {
	const lesson = (await guideFile(q.id))?.lesson;
	if (!lesson) {
		throw new Error(`No lesson for ${q.id} yet. Run scripts/write-guides.ts.`);
	}
	return lesson;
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
		lesson: await lessonFor(q),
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

function input(q: LessonInput): LessonInput {
	return {
		title: q.title,
		kind: q.kind,
		intro: q.intro,
		skills: q.skills,
		levels: q.levels,
	};
}

const DISCUSS_SYSTEM = `You're the tutor who wrote this morning's lesson email, and you reply by email to the person who read it. They answered the questions at the end, asked questions of their own, or both. They wrote prose, away from a code editor.

${READER}

How to reply:
- If they asked a question or said they're unsure about something, answer that first, fully, like a teacher: plain words, a tiny example or a trace by hand, and every term explained. Don't assume they remember the lesson's wording.
- Then go through their answers. Say what's right, specifically, without flattery. Correct what's wrong and say why. Add the one or two things they missed that matter most. Use the tutor notes, but don't quote them.
- Ask one follow-up question that takes their thinking a step further, and that they can answer with what they know now.
- Finish by saying where they'll put it into practice on the website: the level, by number and name, and what it asks ("You'll build this in level 1, Group items by a key, which puts each item in its group.").

There's no score. Never write a complete solution, or more than a few lines of code. If they sent code, don't review it line by line: say code is submitted and graded on the website, then discuss the ideas it shows. If they're carrying on an earlier exchange, respond to what they just said.

Length: what the answer needs. Around 200 words when they only answered the questions; longer when you're explaining something they asked about. Plain, warm language. Markdown, with \`backticks\` for identifiers. Use American English. Don't mention interviews or hiring.`;

const DISCUSS_UI_ADDENDUM = `

This problem is a front-end ticket. Talk in terms of components, where state lives, what's derived, effects and their cleanup, loading and error states, and accessibility.`;

export function createDiscussant(opts: ClaudeOptions): Discussant {
	const client = createClient(opts);
	if (!client) return placeholderDiscussant;
	return async (input) => {
		const questions = input.lesson.questions
			.map((c, i) => `${i + 1}. ${c.question}\n   Tutor notes: ${c.notes}`)
			.join("\n");
		const convo = input.conversation
			.map((m) => `${m.role === "you" ? "Them" : "You"}: ${m.content}`)
			.join("\n\n");
		const response = await client.beta.messages.create({
			model: MODEL,
			max_tokens: 16000,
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
					content: `${context(input)}\n\n# The short version they read first\n\n${input.lesson.tldr}\n\n# The lesson they read\n\n${input.lesson.body}\n\n# The questions at the end of it\n\n${questions}\n\n# The conversation so far\n\n${convo}\n\nWrite your reply to them.`,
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

const placeholderDiscussant: Discussant = async (input) =>
	`Placeholder reply: set \`ANTHROPIC_API_KEY\` for a real discussion. You said: "${input.conversation.at(-1)?.content.slice(0, 80) ?? ""}". You'll build it in level 1, ${input.levels[0]?.name ?? ""}.`;
