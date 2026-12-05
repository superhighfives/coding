import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import {
	type Kind,
	type LessonQuestion,
	type Level,
	lessons,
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
 * The email side: the daily email is a lesson on every idea behind a problem,
 * ending in a few questions. A reply gets a discussion back, not a score. The
 * code itself happens on the website. Level 0 of the run's messages holds the
 * discussion.
 */

export interface Lesson {
	body: string; // markdown
	questions: LessonQuestion[];
	/** Written without an API key. Not stored, so a real one comes later. */
	placeholder?: boolean;
}

export interface LessonInput {
	title: string;
	kind: Kind;
	intro: string;
	skills: string[];
	levels: Level[];
}

export type LessonWriter = (input: LessonInput) => Promise<Lesson>;

export interface DiscussInput extends LessonInput {
	lesson: Lesson;
	conversation: { role: "you" | "tutor"; content: string }[]; // ends with yours
}

export type Discussant = (input: DiscussInput) => Promise<string>;

export interface DiscussDeps extends Store {
	writeLesson: LessonWriter;
	discuss: Discussant;
}

/** The level of the run's messages that holds the email discussion. */
const DISCUSSION = 0;

/** The stored lesson for a question, writing it the first time. */
export async function lessonFor(
	d: Pick<DiscussDeps, "db" | "now" | "writeLesson">,
	q: Question,
): Promise<Lesson> {
	const found = await d.db.query.lessons.findFirst({
		where: eq(lessons.questionId, q.id),
	});
	if (found) return { body: found.body, questions: found.questions };
	const { placeholder, ...lesson } = await d.writeLesson(input(q));
	if (placeholder) return lesson;
	await d.db
		.insert(lessons)
		.values({
			questionId: q.id,
			...lesson,
			createdAt: new Date(d.now?.() ?? Date.now()),
		})
		.onConflictDoNothing();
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
		lesson: await lessonFor(d, q),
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

function input(q: Question): LessonInput {
	return {
		title: q.title,
		kind: q.kind,
		intro: q.intro,
		skills: q.skills,
		levels: q.levels,
	};
}

/** Every level's prompt, then every model answer, for Claude's reference. */
function context(input: LessonInput): string {
	const all = questionContext({ ...input, level: input.levels.length });
	const answers = input.levels
		.map((l) => `## Model answer · Level ${l.n}\n\n${l.answer}`)
		.join("\n\n");
	return `${all}\n\n# Model answers (reference only, never reveal them)\n\n${answers}`;
}

const LessonSchema = z.object({
	body: z.string(),
	questions: z
		.array(z.object({ question: z.string(), notes: z.string() }))
		.min(2)
		.max(4),
});

const READER = `The reader can write everyday JavaScript and TypeScript: variables, functions, arrays, objects, \`if\` and \`for\`. They are new to algorithmic problem solving, and to many language features and computer-science terms. Assume nothing beyond that. They said this about an earlier email that asked questions without teaching first: "There's no context on what these ideas are, where they come from, what things like keyOf, group by, constructor, the key being constructor (?!?!) [mean], statements like 'For the counts-sorted-by-size level, two groups tie on size.' I don't know what any of it means."`;

const LESSON_SYSTEM = `You write the lesson in a daily email for one person who is learning TypeScript problem solving. They read it on their phone, away from a code editor. Later they build the problem on a website that has the editor, hints, a step-by-step walkthrough and the model answers. Your lesson teaches every idea behind the problem first, so that nothing in it is unfamiliar when they sit down to build it. It's a lesson you walk through together, not a quiz.

${READER}

The rules that matter most:
- Explain every term the first time you use it, in plain words, before you rely on it. That includes names from the problem (a parameter such as \`keyOf\`, a function name, a return type), language features (generics, \`Map\`, tuples, callbacks, comparators), and computer-science terms (stable sort, O(n), hash map). If you're about to put something in backticks, check you've said what it is.
- Never refer to something they haven't seen. They haven't read the problem statement, so introduce it yourself. Before you mention a level, say what it asks. Don't say "the tie case" or "level 2" as if they know what that means.
- Show it, then say it. Use small code examples (a few lines, in \`\`\`ts blocks) and trace them by hand: write out what happens step by step on a tiny input, as a numbered list or a small table, including the values of the variables at each step.
- Say where ideas come from when that helps: the everyday job they do, where else they show up (SQL's GROUP BY, a spreadsheet pivot table, a library function, a newer built-in), and why they exist.
- Answer the "why" behind each choice, and name the confusions a beginner is likely to have. For example: the difference between keeping items and keeping counts; why a value stored in a \`Map\` can change without calling \`set\` again; what "keys are compared by identity" means.
- Don't mention the questions at the end, or what they ask, inside the lesson body. The body is read first, and the questions are added after it.
- Teach, don't solve. Build up every piece they need, and walk through the approach on an example, but don't write the complete solution to any level. Short fragments that show one idea are fine.

Write the body in markdown, with ## headings and no title (the email adds one). Use this shape:
1. The problem in plain words. What we're building, an everyday situation where you'd need it, and what each level asks, in a sentence or two each, with an example input and output. Introduce the function's name and signature here and explain each parameter and the return type.
2. One section for each idea the problem needs, in the order they're needed: what it is, why it exists, a tiny example that isn't this problem, how it applies here, and the usual mistake. Usually three to six ideas.
3. "Walking through it": trace the approach for level 1 by hand on a small example, step by step. Then say what changes for each later level, and trace the part that's new.
4. "Words to know": a short glossary of every term the lesson introduced, one line each.

Length: as long as it takes to explain everything well, usually 1,500 to 3,000 words. Keep paragraphs short, since it's read on a phone. Write warmly and directly, like a patient senior engineer pairing with them. Use American English. Don't mention interviews or hiring.

questions: two to four questions for the end of the lesson, usually three. They answer by email in a few sentences of prose, with no code. Each question:
- uses only ideas the lesson explained, and stands on its own: restate the situation inside the question ("If two file types both appear twice, which comes first in the counts, and why?"), rather than refer to a level or a case by name.
- asks them to reason, not recall: predict what happens on a small input, choose between two approaches and say why, or explain why a trap is a trap.
- is one or two sentences.
For each question, also write notes: two to four sentences on what a strong answer covers, and the misconception to watch for. The notes go to the tutor who replies, never to the person.`;

const LESSON_UI_ADDENDUM = `

This problem is a front-end ticket: a small existing React and TypeScript codebase, a mockup, and a feature to build in levels. Teach the React ideas it needs, such as components and props, state and who owns it, values you compute instead of store, effects and their cleanup, controlled inputs, loading and error states, and what a keyboard or screen reader user needs. Introduce the codebase's files and components the first time you mention them. Your examples are small TSX snippets in \`\`\`tsx blocks.`;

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

export function createLessonWriter(opts: ClaudeOptions): LessonWriter {
	const client = createClient(opts);
	if (!client) return placeholderLesson;
	return async (input) => {
		// Streamed: a long lesson can outlast a non-streaming request's timeout.
		const response = await client.beta.messages
			.stream({
				model: MODEL,
				max_tokens: 32000,
				betas: ["server-side-fallback-2026-07-01"],
				fallbacks: "default",
				thinking: { type: "adaptive" },
				output_config: {
					effort: "high",
					format: betaZodOutputFormat(LessonSchema),
				},
				system:
					input.kind === "UI"
						? LESSON_SYSTEM + LESSON_UI_ADDENDUM
						: LESSON_SYSTEM,
				messages: [{ role: "user", content: context(input) }],
			})
			.finalMessage();
		if (response.stop_reason !== "end_turn" || !response.parsed_output) {
			throw new Error(`Couldn't write the lesson (${response.stop_reason})`);
		}
		return response.parsed_output;
	};
}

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
					content: `${context(input)}\n\n# The lesson they read\n\n${input.lesson.body}\n\n# The questions at the end of it\n\n${questions}\n\n# The conversation so far\n\n${convo}\n\nWrite your reply to them.`,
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

const placeholderLesson: LessonWriter = async (input) => ({
	placeholder: true,
	body: `## The problem\n\nPlaceholder lesson: set \`ANTHROPIC_API_KEY\` to have Claude write a real one for ${input.title}.`,
	questions: [
		{
			question: `In a few sentences, what is ${input.title} asking you to build?`,
			notes: "Placeholder.",
		},
		{
			question: "Which small example would you trace by hand first, and why?",
			notes: "Placeholder.",
		},
	],
});

const placeholderDiscussant: Discussant = async (input) =>
	`Placeholder reply: set \`ANTHROPIC_API_KEY\` for a real discussion. You said: "${input.conversation.at(-1)?.content.slice(0, 80) ?? ""}". You'll build it in level 1, ${input.levels[0]?.name ?? ""}.`;
