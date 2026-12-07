import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Feedback } from "#/db/schema";
import { type ClaudeOptions, createClient, MODEL } from "./claude";
import { PASS_SCORE } from "./picker";
import type { Kind, Level } from "./questions-md";

/**
 * Grades one answer to one level with Claude, returning structured feedback.
 * Without an ANTHROPIC_API_KEY (local dev) it returns a placeholder that
 * passes, so the whole flow still works offline.
 */

export { MODEL };

export interface GradeInput {
	title: string;
	kind: Kind;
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

const SYSTEM = `You review answers to daily TypeScript practice problems. The person is brushing up on Node, JavaScript and TypeScript by solving one problem a day and replying with code (sometimes pseudocode or a plan). Problems are often built in levels: each level extends the code from the last, so a design that makes the next level easy matters. They're newer to this kind of problem solving, so explain the why behind each point in a sentence, the way a patient senior engineer would, and name the general pattern when it helps (for example "this is the classic sliding-window shape").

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

// UI tickets practise a front-end screen: extend a small React codebase to
// match a mockup. The grader can't render their code, so it reads it against
// the ticket, the mockup spec and the codebase they were given.
const UI_SYSTEM = `You review answers to front-end practice tickets. Each ticket gives a small existing React and TypeScript codebase, a mockup (a wireframe plus spec values, the way Figma's inspect panel shows them) and a feature to build, in levels that each extend the last. The person is a design engineer preparing for a timed front-end screen where they extend an unfamiliar codebase to match a Figma mockup, without AI tools. Review the way a senior front-end engineer pairing with them would: explain the why behind each point in a sentence, and name the React pattern when it helps (for example "this is derived state" or "lift this state to the parent").

Score from 1 to 5:
5: Every behaviour the level asks for works, including the edge cases it names. State is minimal and in the right place, the code reuses what the codebase already has, and it matches the mockup spec. A teammate would approve it as is.
4: Works, with minor issues: a missed edge case, a spec value that's off, a small accessibility gap, a naming or typing nit.
3: The main interaction works and it's a sound base for the next level, but there are real bugs or missing requirements.
2: The right idea, but an interaction is broken or important requirements are missing.
1: Doesn't build the ticket, or isn't an attempt at it.

What to check, most important first:
- Behaviour: walk through each interaction the ticket describes (click, type, submit, keyboard) and trace what their state does. Say exactly which action breaks and what the user sees instead.
- State: is it the minimum? Values that can be computed from props or other state (counts, filtered lists, totals, "is valid") should be computed while rendering, not stored and synced. Is it in the lowest component that needs it, lifted only as far as needed? Updates must be immutable (no push or mutation of state arrays or objects). Use the updater form (\`setX(x => ...)\`) when the next value depends on the last.
- Lists: stable keys from the data, not the index, when items can be added, removed or reordered.
- Effects: only for syncing with something outside React (fetching, timers, subscriptions, storage). Flag effects that only compute or copy state. Fetches need loading, error and empty states, and must ignore or abort stale responses. Timers and listeners need cleanup.
- The codebase: reusing its components, types, helpers and CSS variables is part of the job. Flag a new button, colour or helper that duplicates one they were given.
- The mockup: compare against the spec values (spacing, sizes, colours, states such as hover, selected and disabled). A wrong value costs little on its own; missing a state the mockup shows costs more.
- Accessibility basics: real \`<button>\`s for actions, labels for inputs, focus that goes somewhere sensible, and the ARIA the ticket asks for.

Rules:
- Grade against the level's ticket, not the model answer. Different approaches are fine if they meet it. Don't penalise not having built later levels yet, but reward a structure that makes them easy.
- Pseudocode or a plan, with no runnable code, scores at most 3. Say what's missing to make it real code.
- If the model answer was revealed before this attempt, score at most 3.
- They may send only the files they changed. Assume the rest of the codebase is as given.
- Small slips that obviously aren't the point (a missing import, a typo in a class name) shouldn't cost more than half a point. Note them.
- Keep every item short and concrete. Quote their identifiers in backticks. Plain language, no flattery.

Fields:
- summary: one or two sentences, the verdict.
- works: what's right (one to four items).
- issues: bugs, missed requirements, state and design problems, most important first, each with a fix. Empty if there are none.
- complexity: where their state lives and why, what's derived, any effects, and anything that re-renders more than it needs to. Two to four sentences.
- goingFurther: one follow-up question an interviewer might ask next (a new requirement, an edge case, a trade-off), phrased as a question.`;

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

export function createGrader(opts: ClaudeOptions): Grader {
	const client = createClient(opts);
	if (!client) return placeholderGrader;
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
			system: input.kind === "UI" ? UI_SYSTEM : SYSTEM,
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
		"Placeholder feedback: set `ANTHROPIC_API_KEY` to have Claude review your answer.",
	works: [
		`Received ${input.answer.split("\n").length} lines for level ${input.level}.`,
	],
	issues: [],
	complexity: "Not assessed.",
	goingFurther:
		"What would you change if the input were a million times bigger?",
});

export { describe as describeForGrader };
