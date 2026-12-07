/**
 * Parses questions/questions.md (format in questions/FORMAT.md). Throws with
 * the question id and a reason on anything malformed, so a bad edit fails the
 * build (see bank-plugin.ts) instead of shipping half a question.
 */

/** One level of a question, as parsed from questions/questions.md. */
export interface Level {
	n: number;
	name: string;
	prompt: string;
	hints: string[];
	answer: string;
}

export type Difficulty = "Intro" | "Easy" | "Medium" | "Hard";
export type Kind = "Build" | "Classic" | "UI";

export interface ParsedQuestion {
	id: string;
	num: number;
	title: string;
	topic: string;
	difficulty: Difficulty;
	kind: Kind;
	skills: Skill[];
	intro: string;
	levels: Level[];
}

const DIFFICULTIES: Difficulty[] = ["Intro", "Easy", "Medium", "Hard"];

/** The fixed skill list (see questions/FORMAT.md). Training wheels fade per skill. */
export const SKILLS = [
	"arrays",
	"strings",
	"maps",
	"sorting",
	"two-pointers",
	"sliding-window",
	"binary-search",
	"stacks-queues",
	"linked-lists",
	"recursion",
	"trees",
	"graphs",
	"heaps",
	"intervals",
	"dp",
	"parsing",
	"classes",
	"time",
	"async",
	"js",
	"react-components",
	"react-state",
	"react-effects",
] as const;
export type Skill = (typeof SKILLS)[number];
const KINDS: Kind[] = ["Build", "Classic", "UI"];

export function difficultyRank(d: Difficulty): number {
	return DIFFICULTIES.indexOf(d);
}

export function parseQuestions(md: string): ParsedQuestion[] {
	const blocks = splitOutsideFences(md.replace(/\r\n/g, "\n"));
	const out: ParsedQuestion[] = [];
	const seen = new Set<string>();
	for (const block of blocks) {
		if (!block.trim()) continue;
		// Anything before the first question (a file header) is ignored.
		const start = block.search(/^## [A-Z]{3} ·/m);
		if (start === -1) continue;
		const q = parseQuestion(block.slice(start), out.length + 1);
		if (seen.has(q.id)) throw new Error(`${q.id}: duplicate id`);
		seen.add(q.id);
		out.push(q);
	}
	return out;
}

/** Splits on lines that are exactly `---`, ignoring any inside ``` fences. */
function splitOutsideFences(md: string): string[] {
	const blocks: string[] = [];
	let current: string[] = [];
	let fence: string | null = null;
	for (const line of md.split("\n")) {
		const f = line.match(/^\s*(`{3,}|~{3,})/);
		if (f) {
			if (fence === null) fence = f[1];
			else if (line.trim().startsWith(fence)) fence = null;
		}
		if (fence === null && line.trim() === "---") {
			blocks.push(current.join("\n"));
			current = [];
		} else {
			current.push(line);
		}
	}
	blocks.push(current.join("\n"));
	return blocks;
}

/** `num` is the question's place in the file, which orders the bank. */
function parseQuestion(block: string, num: number): ParsedQuestion {
	const lines = block.split("\n");
	const head = lines[0].match(/^## ([A-Z]{3})\s*·\s*(.+?)\s*$/);
	if (!head) throw new Error(`Bad heading: ${lines[0]}`);
	const [, id, title] = head;

	const field = (name: string) => {
		const m = block.match(
			new RegExp(`^\\*\\*${name}:\\*\\*\\s*(.+?)\\s*$`, "m"),
		);
		if (!m) throw new Error(`${id}: missing **${name}:**`);
		return m[1];
	};
	const topic = field("Topic");
	const difficulty = field("Difficulty") as Difficulty;
	const kind = field("Kind") as Kind;
	if (!DIFFICULTIES.includes(difficulty))
		throw new Error(`${id}: difficulty must be ${DIFFICULTIES.join(", ")}`);
	if (!KINDS.includes(kind))
		throw new Error(`${id}: kind must be ${KINDS.join(", ")}`);
	const skills = field("Skills")
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean) as Skill[];
	const unknown = skills.filter((s) => !SKILLS.includes(s));
	if (skills.length === 0 || skills.length > 3 || unknown.length)
		throw new Error(
			`${id}: skills must be one to three of ${SKILLS.join(", ")}${unknown.length ? ` (unknown: ${unknown.join(", ")})` : ""}`,
		);

	const sections = splitHeadings(lines.slice(1), "### ");
	const intro = stripFields(sections.preamble).trim();
	if (sections.parts.length === 0) throw new Error(`${id}: no levels`);

	const levels = sections.parts.map((part, i): Level => {
		const m = part.heading.match(/^Level (\d+)\s*·\s*(.+)$/);
		if (!m) throw new Error(`${id}: bad level heading "${part.heading}"`);
		const n = Number(m[1]);
		if (n !== i + 1) throw new Error(`${id}: levels must be numbered 1..n`);
		const sub = splitHeadings(part.body, "#### ");
		const get = (name: string) => {
			const body = sub.parts
				.find((p) => p.heading === name)
				?.body.join("\n")
				.trim();
			if (!body) throw new Error(`${id} level ${n}: missing #### ${name}`);
			return body;
		};
		return {
			n,
			name: m[2].trim(),
			prompt: get("Prompt"),
			hints: parseHints(get("Hints")),
			answer: get("Model answer"),
		};
	});

	return {
		id,
		num,
		title,
		topic,
		difficulty,
		kind,
		skills,
		intro,
		levels,
	};
}

interface Sections {
	preamble: string;
	parts: { heading: string; body: string[] }[];
}

/** Splits lines on headings with the given prefix, outside code fences. */
function splitHeadings(lines: string[], prefix: string): Sections {
	const pre: string[] = [];
	const parts: Sections["parts"] = [];
	let fence = false;
	for (const line of lines) {
		if (/^\s*(`{3,}|~{3,})/.test(line)) fence = !fence;
		if (!fence && line.startsWith(prefix)) {
			parts.push({ heading: line.slice(prefix.length).trim(), body: [] });
		} else if (parts.length) {
			parts[parts.length - 1].body.push(line);
		} else {
			pre.push(line);
		}
	}
	return { preamble: pre.join("\n"), parts };
}

function stripFields(text: string): string {
	return text.replace(/^\*\*(Topic|Difficulty|Kind|Skills):\*\*.*$/gm, "");
}

/** A numbered (or bulleted) list; continuation lines join their item. */
function parseHints(text: string): string[] {
	const hints: string[] = [];
	for (const line of text.split("\n")) {
		const m = line.match(/^\s*(?:\d+[.)]|[-*])\s+(.*)$/);
		if (m) hints.push(m[1]);
		else if (line.trim() && hints.length)
			hints[hints.length - 1] += `\n${line.trim()}`;
	}
	if (hints.length === 0) throw new Error("hints must be a list");
	return hints;
}
