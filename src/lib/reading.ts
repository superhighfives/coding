import { SKILLS, type Skill } from "./questions-md";

/**
 * Reading: short pieces on the ideas behind the questions, like the primers
 * but standalone. Each lives in `reading/<track>/<nn>-<slug>.md` (see
 * reading/FORMAT.md). The folder is the track and the number is the order.
 */

export const TRACKS = [
	{ id: "foundations", name: "Foundations" },
	{ id: "computer-science", name: "Classic computer science" },
	{ id: "interview", name: "Interview-style problems" },
	{ id: "react", name: "React and front end" },
] as const;
export type TrackId = (typeof TRACKS)[number]["id"];

export interface Reading {
	slug: string;
	track: TrackId;
	title: string;
	summary: string;
	skills: Skill[];
	body: string;
}

/** Parses one file. `path` is relative to reading/, e.g. `foundations/01-values.md`. */
export function parseReading(path: string, md: string): Reading {
	const match = path.match(/^([a-z-]+)\/\d+-([a-z0-9-]+)\.md$/);
	if (!match) throw new Error(`${path}: name it <track>/<nn>-<slug>.md`);
	const [, trackId, slug] = match;
	const track = TRACKS.find((t) => t.id === trackId)?.id;
	if (!track) throw new Error(`${path}: unknown track ${trackId}`);

	const lines = md.replace(/\r\n/g, "\n").split("\n");
	const titleAt = lines.findIndex((l) => l.startsWith("# "));
	if (titleAt === -1) throw new Error(`${path}: missing a # title`);
	const fields = new Map<string, string>();
	let i = titleAt + 1;
	for (; i < lines.length; i++) {
		const field = lines[i].match(/^\*\*(\w[\w ]*):\*\*\s*(.*)$/);
		if (field) fields.set(field[1], field[2].trim());
		else if (lines[i].trim()) break;
	}

	const summary = fields.get("In short");
	if (!summary) throw new Error(`${path}: missing **In short:**`);
	const named = (fields.get("Skills") ?? "")
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	const skills = SKILLS.filter((s) => named.includes(s));
	if (skills.length !== named.length)
		throw new Error(`${path}: skills must come from ${SKILLS.join(", ")}`);

	return {
		slug,
		track,
		title: lines[titleAt].slice(2).trim(),
		summary,
		skills,
		body: lines.slice(i).join("\n").trim(),
	};
}

/** Every piece, in track order then file order. Slugs are unique. */
export function parseAll(files: Record<string, string>): Reading[] {
	const all = Object.keys(files)
		.sort()
		.map((path) => parseReading(path, files[path]));
	const seen = new Set<string>();
	for (const r of all) {
		if (seen.has(r.slug)) throw new Error(`duplicate reading slug ${r.slug}`);
		seen.add(r.slug);
	}
	const rank = (t: TrackId) => TRACKS.findIndex((x) => x.id === t);
	return all.sort((a, b) => rank(a.track) - rank(b.track));
}

// Bundled at build time, so edits ship on deploy with no seeding.
const files = import.meta.glob<string>("/reading/*/*.md", {
	query: "?raw",
	import: "default",
	eager: true,
});

export const READINGS = parseAll(
	Object.fromEntries(
		Object.entries(files).map(([p, md]) => [p.replace(/^\/reading\//, ""), md]),
	),
);

/** The first piece, in reading order, that covers this skill. */
export function primaryReading(skill: string): Reading | undefined {
	return READINGS.find((r) => r.skills.some((s) => s === skill));
}
