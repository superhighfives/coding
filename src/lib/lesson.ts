import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { LessonQuestion } from "#/db/schema";
import {
	type ClaudeOptions,
	createClient,
	MODEL,
	questionContext,
} from "./claude";
import type { Kind, Level } from "./questions-md";

/**
 * Writes the lesson in a question's daily email: an explanation of every idea
 * the question uses, then a few questions to answer by reply. Written ahead
 * by scripts/write-guides.ts, like the guides (guide.ts), and read from
 * questions/guides/ by the site (guides.ts).
 */

export interface Lesson {
	/** The short version, read first: what to know, with a code example or two. Markdown. */
	tldr: string;
	body: string; // markdown
	questions: LessonQuestion[];
}

export interface LessonInput {
	title: string;
	kind: Kind;
	intro: string;
	skills: string[];
	levels: Level[];
}

export type LessonWriter = (input: LessonInput) => Promise<Lesson>;

/** Every level's prompt, then every model answer, for Claude's reference. */
export function context(input: LessonInput): string {
	const all = questionContext({ ...input, level: input.levels.length });
	const answers = input.levels
		.map((l) => `## Model answer · Level ${l.n}\n\n${l.answer}`)
		.join("\n\n");
	return `${all}\n\n# Model answers (reference only, never reveal them)\n\n${answers}`;
}

const LessonSchema = z.object({
	tldr: z.string(),
	body: z.string(),
	questions: z
		.array(z.object({ question: z.string(), notes: z.string() }))
		.min(2)
		.max(4),
});

export const READER = `The reader can write everyday JavaScript and TypeScript: variables, functions, arrays, objects, \`if\` and \`for\`. They are new to algorithmic problem solving, and to many language features and computer-science terms. Assume nothing beyond that. They said this about an earlier email that asked questions without teaching first: "There's no context on what these ideas are, where they come from, what things like keyOf, group by, constructor, the key being constructor (?!?!) [mean], statements like 'For the counts-sorted-by-size level, two groups tie on size.' I don't know what any of it means."`;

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

tldr: the short version, shown above the lesson, for a reader with little time or energy. Someone who reads only this should know what the problem asks and the two or three ideas it needs. Use this shape, in markdown with no headings:
- One sentence that says what we're building, in plain words.
- Three to five bullets under "What you need to know:", one idea each, one or two short sentences per bullet. Explain any term in the bullet that uses it.
- One or two tiny \`\`\`ts examples (three to eight lines each) that show the key idea on an input that isn't this problem, with the result in a comment.
About 120 to 220 words. No solution, and no mention of the questions at the end.

Write the body in markdown, with ## headings and no title (the email adds one). Use this shape:
1. The problem in plain words. What we're building, an everyday situation where you'd need it, and what each level asks, in a sentence or two each, with an example input and output. Introduce the function's name and signature here and explain each parameter and the return type.
2. One section for each idea the problem needs, in the order they're needed: what it is, why it exists, a tiny example that isn't this problem, how it applies here, and the usual mistake. Usually three to five ideas.
3. "Walking through it": trace the approach for level 1 by hand on a small example, step by step. Then say what changes for each later level, and trace the part that's new.
4. "Words to know": a short glossary of every term the lesson introduced, one line each.

Length: 1,000 to 1,800 words. Choose the ideas that matter most and explain them well, rather than cover every detail. The reader can ask about anything else by reply. Keep paragraphs short, since it's read on a phone. Write warmly and directly, like a patient senior engineer pairing with them. Use American English. Don't mention interviews or hiring.

questions: two to four questions for the end of the lesson, usually three. They answer by email in a few sentences of prose, with no code. Each question:
- uses only ideas the lesson explained, and stands on its own: restate the situation inside the question ("If two file types both appear twice, which comes first in the counts, and why?"), rather than refer to a level or a case by name.
- asks them to reason, not recall: predict what happens on a small input, choose between two approaches and say why, or explain why a trap is a trap.
- is one or two sentences.
For each question, also write notes: two to four sentences on what a strong answer covers, and the misconception to watch for. The notes go to the tutor who replies, never to the person.`;

const LESSON_UI_ADDENDUM = `

This problem is a front-end ticket: a small existing React and TypeScript codebase, a mockup, and a feature to build in levels. Teach the React ideas it needs, such as components and props, state and who owns it, values you compute instead of store, effects and their cleanup, controlled inputs, loading and error states, and what a keyboard or screen reader user needs. Introduce the codebase's files and components the first time you mention them. Your examples are small TSX snippets in \`\`\`tsx blocks.`;

/** For scripts/write-guides.ts, which writes every lesson ahead of time. */
export function createLessonWriter(opts: ClaudeOptions): LessonWriter {
	const client = createClient(opts);
	if (!client) throw new Error("Writing lessons needs ANTHROPIC_API_KEY.");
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
		opts.onUsage?.(response.usage);
		if (response.stop_reason !== "end_turn" || !response.parsed_output) {
			throw new Error(`Couldn't write the lesson (${response.stop_reason})`);
		}
		return response.parsed_output;
	};
}
