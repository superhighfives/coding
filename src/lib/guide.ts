import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { GuideStep, Kind, Level } from "#/db/schema";
import {
	type ClaudeOptions,
	createClient,
	MODEL,
	questionContext,
} from "./claude";

/**
 * Writes the training wheels for one level: a short concept primer, starter
 * code with TODOs where the logic goes, and a step-by-step walkthrough you
 * work through one step at a time. Generated once per level and stored.
 */

export interface Guide {
	primer: string;
	starter: string;
	steps: GuideStep[];
	/** Written without an API key. Not stored, so a real one comes later. */
	placeholder?: boolean;
}

export interface GuideInput {
	title: string;
	kind: Kind;
	intro: string;
	skills: string[];
	levels: Level[];
	level: number;
}

export type GuideWriter = (input: GuideInput) => Promise<Guide>;

const GuideSchema = z.object({
	primer: z.string(),
	starter: z.string(),
	steps: z
		.array(
			z.object({ title: z.string(), task: z.string(), reveal: z.string() }),
		)
		.min(3)
		.max(7),
});

const SYSTEM = `You write the learning material for a daily TypeScript practice problem. The person is new to this kind of problem solving: they can write code, but they often don't know where to start, which data structure to reach for, or how to break a problem down. Your job is to teach them how to think about it, not to hand them the answer.

You'll get the problem and its model answer. The model answer is for your reference: never paste it, and never give away a complete solution anywhere.

Write three things:

primer: A short lesson (150 to 300 words, markdown) on the one or two ideas this level needs, such as using a Map as a lookup, sorting with a comparator, or a stack for undo. Explain the idea in plain language, show a tiny example that is NOT this problem (a few lines of TypeScript in a fenced ts block), and say how to recognise when to use it. End with one sentence connecting it to this problem without solving it.

starter: TypeScript starter code that compiles. Include the exact class or function signatures from the prompt, the types, and any fields the design needs, with bodies left as \`// TODO\` comments that describe what each part must do in plain words. Keep TODOs about behaviour ("look up the record; if it's missing, return null"), not code. For levels after the first, assume they have their own earlier code: show only what's new or changed, with a comment like \`// ...your level 1 code stays as it is\`. No solution logic. Just the code, with no surrounding fence.

steps: A walkthrough of 4 to 6 steps that takes them from blank page to working code. Each step has:
- title: a few words ("Work an example by hand", "Pick a data structure").
- task: what to try or decide before reading on, ending in a concrete question or tiny exercise. Two to four sentences.
- reveal: how to think about that step, once they've tried: the reasoning, a sketch, a small code fragment for that piece only. Never the whole solution. Three to eight sentences or a short fragment.
Good walkthroughs go: restate the problem and trace a worked example by hand; choose the data structure and say why; plan the method(s) in plain words; write the core piece; handle the edge cases the prompt mentions; check complexity. Adapt to the problem.

Write simply and warmly, like a patient senior engineer pairing with them. Use \`backticks\` for identifiers. Don't mention interviews or hiring.`;

// Added to SYSTEM for front-end tickets, where the answer is a React component, not a function.
const UI_ADDENDUM = `

This problem is a front-end ticket: a small existing React and TypeScript codebase, a mockup with spec values, and a feature to build. Adapt the three parts to that:
- primer: teach the React idea this level needs, such as lifting state up, computing a value instead of storing it, an effect with a cleanup, a controlled input, or a key that resets a subtree. The tiny example is a few lines of TSX in a fenced tsx block, about something other than this feature.
- starter: the file or files this level changes, as TSX that compiles. Include the props and state with their types, the JSX structure with class names from the codebase's CSS, and \`// TODO\` comments in each handler and wherever behaviour goes. Start each file with a \`// src/...\` comment. Reuse the codebase's components. For levels after the first, show only what changes.
- steps: go from ticket to working UI. List the interactions and states the ticket and mockup ask for; decide what state is needed, where it lives and what can be computed; build the static markup to match the mockup with what the codebase already has; wire up the interactions; handle the empty states, edge cases and accessibility the ticket names; check every example.`;

export function createGuideWriter(opts: ClaudeOptions): GuideWriter {
	const client = createClient(opts);
	if (!client) return placeholderGuide;
	return async (input) => {
		const lvl = input.levels[input.level - 1];
		const response = await client.beta.messages.parse({
			model: MODEL,
			max_tokens: 16000,
			betas: ["server-side-fallback-2026-07-01"],
			fallbacks: "default",
			thinking: { type: "adaptive" },
			output_config: {
				effort: "high",
				format: betaZodOutputFormat(GuideSchema),
			},
			system: input.kind === "UI" ? SYSTEM + UI_ADDENDUM : SYSTEM,
			messages: [
				{
					role: "user",
					content: `${questionContext(input)}\n\n## Model answer for this level (reference only, never reveal it)\n\n${lvl.answer}`,
				},
			],
		});
		if (response.stop_reason === "refusal" || !response.parsed_output) {
			throw new Error(`Couldn't write the guide (${response.stop_reason})`);
		}
		return response.parsed_output;
	};
}

const placeholderGuide: GuideWriter = async (input) => {
	const lvl = input.levels[input.level - 1];
	return {
		placeholder: true,
		primer: `Placeholder primer: set \`ANTHROPIC_API_KEY\` to have Claude write a real one for ${input.title}, level ${lvl.n}.`,
		starter: `// TODO: ${lvl.name}\n`,
		steps: [
			{
				title: "Work an example by hand",
				task: "Take the first worked example and trace it on paper.",
				reveal: "Placeholder step.",
			},
			{
				title: "Pick a data structure",
				task: "What do you need to look up quickly?",
				reveal: "Placeholder step.",
			},
			{
				title: "Write it",
				task: "Fill in the starter code.",
				reveal: "Placeholder step.",
			},
		],
	};
};
