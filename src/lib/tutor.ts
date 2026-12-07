import {
	type ClaudeOptions,
	createClient,
	MODEL,
	questionContext,
} from "./claude";
import type { Kind, Level } from "./questions-md";

/**
 * The back-and-forth: you say where you're stuck, Claude replies with a nudge
 * and one guiding question, never the answer. Plain text (markdown) out.
 */

export interface TutorInput {
	title: string;
	kind: Kind;
	intro: string;
	skills: string[];
	levels: Level[];
	level: number;
	conversation: { role: "you" | "tutor"; content: string }[]; // ends with yours
	draft?: string; // what's in the editor, from the web view
	lastAttempt?: { answer: string; score: number; summary: string };
	stepsSeen: string[]; // walkthrough step titles they've already opened
}

export type Tutor = (input: TutorInput) => Promise<string>;

const SYSTEM = `You're a patient tutor helping someone with a daily TypeScript practice problem. They're new to this kind of problem solving and have told you they're stuck. Help them get unstuck and learn to think it through themselves.

How to reply:
- Start from where they are. If they've shared code or a draft, read it and respond to what's actually there.
- Give one small nudge and ask one guiding question they can act on now. Usually that's a question about a concrete example ("If you call \`set("a", 1)\` and then \`get("a")\`, what has to be stored in between?"), the data structure, or the next tiny step.
- Never write the solution, and never write more than a couple of lines of code for this problem. A tiny generic example of a language feature (how \`Map.get\` works, how a sort comparator returns a number) is fine.
- If they've gone round a few times and are still stuck, get more concrete: name the data structure or the loop shape, or sketch the plan in plain words. Still let them write the code.
- If they ask a direct factual question about JavaScript or TypeScript, answer it plainly, then come back to the problem.
- Keep it short: under 150 words. Warm, plain language, no flattery. Use \`backticks\` for identifiers. Don't mention interviews or hiring.

The model answer is included for your reference only. Don't reveal it or quote it.`;

// Added to SYSTEM for front-end tickets, where the answer is a React component, not a function.
const UI_ADDENDUM = `

This problem is a front-end ticket: extend a small React codebase to match a mockup. Nudge with the questions a front-end engineer asks: what does the user do, what has to be remembered between renders, which component needs it, can it be computed from other state instead of stored, and is anything outside React (the network, a timer, the URL, storage)? Point them at components, helpers and CSS classes the codebase already has. A tiny generic React example, such as how a controlled input or an effect cleanup works, is fine. Never write their component.`;

function render(input: TutorInput): string {
	const lvl = input.levels[input.level - 1];
	const parts = [
		questionContext(input),
		`## Model answer for this level (reference only)\n\n${lvl.answer}`,
	];
	if (input.stepsSeen.length) {
		parts.push(
			`## Walkthrough steps they've opened\n\n${input.stepsSeen.map((t) => `- ${t}`).join("\n")}`,
		);
	}
	if (input.lastAttempt) {
		parts.push(
			`## Their last submitted attempt (scored ${input.lastAttempt.score}/5: ${input.lastAttempt.summary})\n\n<attempt>\n${input.lastAttempt.answer}\n</attempt>`,
		);
	}
	if (input.draft?.trim()) {
		parts.push(
			`## What's in their editor right now\n\n<draft>\n${input.draft}\n</draft>`,
		);
	}
	const convo = input.conversation
		.map((m) => `${m.role === "you" ? "Them" : "You (tutor)"}: ${m.content}`)
		.join("\n\n");
	parts.push(
		`## Conversation so far\n\n${convo}\n\nWrite your next reply to them.`,
	);
	return parts.join("\n\n");
}

export function createTutor(opts: ClaudeOptions): Tutor {
	const client = createClient(opts);
	if (!client) return placeholderTutor;
	return async (input) => {
		const response = await client.beta.messages.create({
			model: MODEL,
			max_tokens: 4000,
			betas: ["server-side-fallback-2026-07-01"],
			fallbacks: "default",
			thinking: { type: "adaptive" },
			output_config: { effort: "medium" },
			system: input.kind === "UI" ? SYSTEM + UI_ADDENDUM : SYSTEM,
			messages: [{ role: "user", content: render(input) }],
		});
		if (response.stop_reason === "refusal") {
			throw new Error("The tutor declined to answer that.");
		}
		const text = response.content
			.map((b) => (b.type === "text" ? b.text : ""))
			.join("")
			.trim();
		if (!text)
			throw new Error(`The tutor had nothing to say (${response.stop_reason})`);
		return text;
	};
}

const placeholderTutor: Tutor = async (input) =>
	`Placeholder tutor reply: set \`ANTHROPIC_API_KEY\` for real help. What does the first example in level ${input.level} need you to remember between calls?`;

export { render as renderForTutor };
