import { marked } from "marked";
import { bankIndex } from "./bank";
import { escapeHtml } from "./html";
import type { Kind } from "./questions-md";
import { READINGS } from "./reading";

/**
 * Essays: the long reads the daily email sends, one a day. Each lives in
 * `essays/<nn>-<slug>.md` (see essays/FORMAT.md). The number is the order.
 */

export interface Essay {
	/** The URL, and how sends are tracked. Never rename one. */
	slug: string;
	title: string;
	/** The question, and why it matters. Shown under the title. */
	dek: string;
	minutes: number;
	/** Reading slugs, for "Go deeper". */
	reading: string[];
	/** Question ids, for "Push yourself". */
	practice: string[];
	/** The kind of question it prepares you for. "Send me" can ask for one kind. */
	kind: Kind;
	/** The "## The short version" section, without its heading: read first. */
	tldr: string;
	body: string;
}

const list = (value: string | undefined) =>
	(value ?? "")
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);

const SHORT = "## The short version";

/** Parses one file. `name` is its file name, e.g. `01-the-map-habit.md`. */
export function parseEssay(name: string, md: string): Essay {
	const slug = name.match(/^\d+-([a-z0-9-]+)\.md$/)?.[1];
	if (!slug) throw new Error(`${name}: name it <nn>-<slug>.md`);

	const lines = md.replace(/\r\n/g, "\n").split("\n");
	const titleAt = lines.findIndex((l) => l.startsWith("# "));
	if (titleAt === -1) throw new Error(`${name}: missing a # title`);
	const fields = new Map<string, string>();
	let i = titleAt + 1;
	for (; i < lines.length; i++) {
		const field = lines[i].match(/^\*\*(\w[\w ]*):\*\*\s*(.*)$/);
		if (field) fields.set(field[1], field[2].trim());
		else if (lines[i].trim()) break;
	}

	const dek = fields.get("In short");
	if (!dek) throw new Error(`${name}: missing **In short:**`);
	const minutes = Number(fields.get("Minutes"));
	if (!Number.isInteger(minutes) || minutes < 1)
		throw new Error(`${name}: **Minutes:** must be a whole number`);

	const kind = fields.get("Kind");
	if (kind !== "UI" && kind !== "Build" && kind !== "Classic")
		throw new Error(`${name}: **Kind:** must be UI, Build or Classic`);

	// The short version runs from its heading to a --- line. Its code blocks
	// never hold one, so there's no need to skip them.
	const rest = lines.slice(i);
	const end = rest.findIndex((l) => l.trim() === "---");
	if (rest[0]?.trim() !== SHORT || end === -1)
		throw new Error(`${name}: start the body with ${SHORT}, ended by ---`);

	return {
		slug,
		title: lines[titleAt].slice(2).trim(),
		dek,
		minutes,
		reading: list(fields.get("Reading")),
		practice: list(fields.get("Practice")),
		kind,
		tldr: rest.slice(1, end).join("\n").trim(),
		body: rest
			.slice(end + 1)
			.join("\n")
			.trim(),
	};
}

/** Every essay, in file order. Slugs are unique. */
export function parseAll(files: Record<string, string>): Essay[] {
	const all = Object.keys(files)
		.sort()
		.map((name) => parseEssay(name, files[name]));
	const seen = new Set<string>();
	for (const e of all) {
		if (seen.has(e.slug)) throw new Error(`duplicate essay slug ${e.slug}`);
		seen.add(e.slug);
	}
	return all;
}

// Bundled at build time, so edits ship on deploy with no seeding.
const files = import.meta.glob<string>("/essays/*.md", {
	query: "?raw",
	import: "default",
	eager: true,
});

export const ESSAYS = parseAll(
	Object.fromEntries(
		Object.entries(files)
			.map(([p, md]) => [p.replace(/^\/essays\//, ""), md] as const)
			// FORMAT.md and MAP.md sit beside the essays.
			.filter(([name]) => /^\d/.test(name)),
	),
);

/** The essays "Send me" allows: one kind, or every essay (null). */
export const essaysOfKind = (kind: Kind | null) =>
	kind ? ESSAYS.filter((e) => e.kind === kind) : ESSAYS;

export const findEssay = (slug: string) => ESSAYS.find((e) => e.slug === slug);

/** The pieces and questions an essay points to, with their titles. Unknown ones are left out. */
export function essayLinks(essay: Essay) {
	const bank = bankIndex();
	return {
		reading: essay.reading.flatMap((slug) => {
			const r = READINGS.find((x) => x.slug === slug);
			return r ? [{ slug, title: r.title, summary: r.summary }] : [];
		}),
		practice: essay.practice.flatMap((id) => {
			const q = bank.find((x) => x.id === id);
			return q ? [{ id, title: q.title, difficulty: q.difficulty }] : [];
		}),
	};
}

export type EssayLinks = ReturnType<typeof essayLinks>;

/**
 * The essay to send next, given when each was last sent (by slug). The first
 * one in order that hasn't gone out wins, so an essay added early is picked up
 * next. Once all have gone out, the one sent longest ago comes round again.
 */
export function pickEssay(
	essays: Essay[],
	sent: Map<string, number>,
): { essay: Essay; review: boolean } | null {
	if (!essays.length) return null;
	const fresh = essays.find((e) => !sent.has(e.slug));
	if (fresh) return { essay: fresh, review: false };
	const oldest = essays.reduce((a, b) =>
		(sent.get(b.slug) ?? 0) < (sent.get(a.slug) ?? 0) ? b : a,
	);
	return { essay: oldest, review: true };
}

/** "<title> · Coding", so a reply's subject still finds the essay. */
export const essaySubject = (e: Pick<Essay, "title">) => `${e.title} · Coding`;

/** Also reads the old "Essay · <title>", so replies to earlier emails still work. */
export function essayFromSubject(subject: string): Essay | undefined {
	const bare = subject.replace(/^(\s*re:\s*)+/i, "");
	const title = (
		bare.match(/^(.+) · Coding$/)?.[1] ?? bare.match(/^Essay · (.+)$/)?.[1]
	)?.trim();
	return title ? ESSAYS.find((e) => e.title === title) : undefined;
}

/**
 * An essay's HTML for the site, with a closed preview of each essay it links:
 * the title and "In short", after the first paragraph or list item that links
 * it. Email keeps plain links, because Gmail drops <details>.
 */
export function withEssayPreviews(html: string, self: string): string {
	const shown = new Set([self]);
	return html.replace(
		/<(p|li)>([\s\S]*?)<\/\1>/g,
		(block, tag: string, inner: string) => {
			let previews = "";
			for (const [, slug] of inner.matchAll(/href="\/essays\/([a-z0-9-]+)"/g)) {
				const e = findEssay(slug);
				if (!e || shown.has(slug)) continue;
				shown.add(slug);
				previews += `<details><summary>Essay · ${escapeHtml(e.title)}</summary><p>${marked.parseInline(e.dek, { async: false })}</p><p><a href="/essays/${slug}">Read it · ${e.minutes} minutes</a></p></details>`;
			}
			if (!previews) return block;
			return tag === "p" ? block + previews : `<li>${inner}${previews}</li>`;
		},
	);
}
