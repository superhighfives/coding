import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Feedback, Level } from "#/db/schema";
import { PASS_SCORE } from "./picker";

/**
 * Grades one answer to one level with Claude, returning structured feedback.
 * Without an ANTHROPIC_API_KEY (local dev) it returns a placeholder that
 * passes, so the whole flow still works offline.
 */

export const MODEL = "claude-sonnet-5-5";

export interface GradeInput {
	title: string;
	intro: string;
	levels: Level[]; // the whole question, for context on where it's heading
	level: number; // the level being graded
	answer: string;
	hintsShown: number;
	answerShown: boolean;
	previous?: { answer: string; score: number }; // your last try at this level
}

export type Grader = (input: GradeInput) => Promise<Feedback>;

const FeedbackSchema = z.object({
	score: z.number().int().min(1).max(5),
	summary: z.string(),
	works: z.array(z.string()),
	issues: z.array(z.string()),
	complexity: z.string(),
	goingFurther: z.string(),
});

const SYSTEM = `You review answers to daily TypeScript practice problems. The person is brushing up on Node, JavaScript and TypeScript by solving one problem a day and replying with code (sometimes pseudocode or a plan). Problems are often built in levels: each level extends the code from the last, so a design that makes the next level easy matters.

Score from 1 to 5:
5: Correct for everything the level specifies, including edge cases. Clean, idiomatic TypeScript a teammate would approve as is.
4: Correct, with minor issues: a missed edge case, a naming or typing nit, something slightly awkward.
3: The core works and it's a sound base for the next level, but there are real bugs or missing requirements to fix.
2: The right idea, but significant bugs, or important requirements missing.
1: Doesn't solve the stated problem, or isn't an attempt at it.

Rules:
- Grade against the level's spec, not the model answer. Different approaches are fine if they meet the spec. Reward simple designs that will extend well to the later levels; don't penalise not having built later levels yet.
- Trace the worked examples from the prompt through their code. Say exactly which input breaks and what it returns instead.
- Pseudocode or a plan, with no runnable code, scores at most 3. Say what's missing to make it real code.
- If the model answer was revealed before this attempt, score at most 3.
- Small syntax slips that obviously aren't the point (a missing semicolon, a typo in a variable name) shouldn't cost more than half a point. Note them.
- Keep every item short and concrete. Quote their identifiers in backticks. Plain language, no flattery.

Fields:
- summary: one or two sentences, the verdict.
- works: what's right (one to four items).
- issues: bugs, missed edge cases and design problems, most important first, each with a fix. Empty if there are none.
- complexity: time and space of their solution for the key operations, and whether that's appropriate.
- goingFurther: one follow-up question worth thinking about (a variation, a scale-up, a trade-off), phrased as a question.`;

function describe(input: GradeInput): string {
	const lvl = input.levels[input.level - 1];
	const parts = [`# ${input.title}`];
	if (input.intro) parts.push(input.intro);
	for (const l of input.levels.slice(0, input.level - 1)) {
		parts.push(`## Earlier: Level ${l.n} · ${l.name}\n\n${l.prompt}`);
	}
	parts.push(
		`## Level ${lvl.n} of ${input.levels.length} · ${lvl.name} (grade this level)\n\n${lvl.prompt}`,
	);
	parts.push(
		`## Model answer for this level (reference only)\n\n${lvl.answer}`,
	);
	const later = input.levels.slice(input.level);
	if (later.length) {
		parts.push(
			`## Later levels (not yet seen by them; for judging design only)\n\n${later.map((l) => `- Level ${l.n} · ${l.name}`).join("\n")}`,
		);
	}
	parts.push(
		`## Context\n\nHints shown for this level: ${input.hintsShown} of ${lvl.hints.length}. Model answer revealed: ${input.answerShown ? "yes" : "no"}.`,
	);
	if (input.previous) {
		parts.push(
			`## Their previous attempt at this level (scored ${input.previous.score})\n\n<previous>\n${input.previous.answer}\n</previous>`,
		);
	}
	parts.push(`## Their answer\n\n<answer>\n${input.answer}\n</answer>`);
	return parts.join("\n\n");
}

export function createGrader(opts: {
	apiKey?: string;
	baseURL?: string;
	workspaceId?: string; // for keys that aren't scoped to a workspace
}): Grader {
	if (!opts.apiKey) return placeholderGrader;
	const client = new Anthropic({
		apiKey: opts.apiKey,
		baseURL: opts.baseURL || undefined,
		defaultHeaders: opts.workspaceId
			? { "anthropic-workspace-id": opts.workspaceId }
			: undefined,
	});
	return async (input) => {
		const response = await client.beta.messages.parse({
			model: MODEL,
			max_tokens: 16000,
			// If Claude declines, re-run on Anthropic's recommended fallback model.
			betas: ["server-side-fallback-2026-07-01"],
			fallbacks: "default",
			thinking: { type: "adaptive" },
			output_config: {
				effort: "high",
				format: betaZodOutputFormat(FeedbackSchema),
			},
			system: SYSTEM,
			messages: [{ role: "user", content: describe(input) }],
		});
		if (response.stop_reason === "refusal") {
			throw new Error("The grader declined to review this answer.");
		}
		if (!response.parsed_output) {
			throw new Error(`Grader returned no feedback (${response.stop_reason})`);
		}
		return response.parsed_output;
	};
}

const placeholderGrader: Grader = async (input) => ({
	score: PASS_SCORE,
	summary:
		"Placeholder feedback: set ANTHROPIC_API_KEY to have Claude review your answer.",
	works: [
		`Received ${input.answer.split("\n").length} lines for level ${input.level}.`,
	],
	issues: [],
	complexity: "Not assessed.",
	goingFurther:
		"What would you change if the input were a million times bigger?",
});

export { describe as describeForGrader };
