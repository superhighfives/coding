import Anthropic from "@anthropic-ai/sdk";

/** One model for grading, guides and the tutor. */
export const MODEL = "claude-sonnet-5-5";

export interface ClaudeOptions {
	apiKey?: string;
	baseURL?: string;
	workspaceId?: string; // for keys that aren't scoped to a workspace
	/** Called with each response's token counts, so a script can report cost. */
	onUsage?: (usage: { input_tokens: number; output_tokens: number }) => void;
}

/** Null without an API key, so callers can fall back to placeholders. */
export function createClient(opts: ClaudeOptions): Anthropic | null {
	if (!opts.apiKey) return null;
	return new Anthropic({
		apiKey: opts.apiKey,
		baseURL: opts.baseURL || undefined,
		defaultHeaders: opts.workspaceId
			? { "anthropic-workspace-id": opts.workspaceId }
			: undefined,
	});
}

/** The parts of a question every prompt shares, up to the given level. */
export function questionContext(q: {
	title: string;
	intro: string;
	skills?: string[];
	levels: { n: number; name: string; prompt: string }[];
	level: number;
}): string {
	const parts = [`# ${q.title}`];
	if (q.skills?.length) parts.push(`Skills: ${q.skills.join(", ")}`);
	if (q.intro) parts.push(q.intro);
	for (const l of q.levels.slice(0, q.level - 1)) {
		parts.push(`## Earlier: Level ${l.n} · ${l.name}\n\n${l.prompt}`);
	}
	const lvl = q.levels[q.level - 1];
	parts.push(
		`## Level ${lvl.n} of ${q.levels.length} · ${lvl.name}\n\n${lvl.prompt}`,
	);
	return parts.join("\n\n");
}
