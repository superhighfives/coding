/**
 * Lists the questions and reading that no essay links, for planning the
 * essays (essays/MAP.md). A written essay counts by its own **Reading:** and
 * **Practice:** lines; a planned one by its row in MAP.md.
 *
 *   bun scripts/essay-coverage.ts
 *
 * It also flags ids and slugs that don't exist, and Practice lists that aren't
 * easiest first.
 */
import { readdirSync, readFileSync } from "node:fs";
import { difficultyRank, parseQuestions } from "../src/lib/questions-md";

// src/lib/essays.ts and src/lib/reading.ts can't be imported here:
// import.meta.glob only exists in Vite.
const questions = parseQuestions(
	readFileSync("questions/questions.md", "utf8"),
);
const readingSlugs = readdirSync("reading", { withFileTypes: true })
	.filter((d) => d.isDirectory())
	.flatMap((d) => readdirSync(`reading/${d.name}`))
	.map((f) => f.match(/^\d+-([a-z0-9-]+)\.md$/)?.[1])
	.filter((s): s is string => Boolean(s));

const list = (s: string | undefined) =>
	(s ?? "")
		.split(",")
		.map((x) => x.trim())
		.filter(Boolean);

type Plan = { slug: string; reading: string[]; practice: string[] };

const written = new Map<string, Plan>();
for (const name of readdirSync("essays")) {
	const slug = name.match(/^\d+-([a-z0-9-]+)\.md$/)?.[1];
	if (!slug) continue;
	const md = readFileSync(`essays/${name}`, "utf8");
	const field = (f: string) =>
		md.match(new RegExp(`^\\*\\*${f}:\\*\\*(.*)$`, "m"))?.[1];
	written.set(slug, {
		slug,
		reading: list(field("Reading")),
		practice: list(field("Practice")),
	});
}

// Table rows: | # | Slug | Title | Idea | Reading | Practice | Status |
const planned = readFileSync("essays/MAP.md", "utf8")
	.split("\n")
	.map((l) => l.split("|").map((c) => c.trim()))
	.filter((c) => /^\d+$/.test(c[1] ?? ""))
	.map(
		(c): Plan => ({ slug: c[2], reading: list(c[5]), practice: list(c[6]) }),
	);

const plans = [
	...planned.map((p) => written.get(p.slug) ?? p),
	...[...written.values()].filter(
		(w) => !planned.some((p) => p.slug === w.slug),
	),
];

const problems: string[] = [];
const byId = new Map(questions.map((q) => [q.id, q]));
for (const p of plans) {
	for (const id of p.practice)
		if (!byId.has(id)) problems.push(`${p.slug}: no question ${id}`);
	for (const s of p.reading)
		if (!readingSlugs.includes(s)) problems.push(`${p.slug}: no reading ${s}`);
	const ranks = p.practice.map((id) =>
		difficultyRank(byId.get(id)?.difficulty ?? "Intro"),
	);
	if (ranks.some((r, i) => i > 0 && r < ranks[i - 1]))
		problems.push(
			`${p.slug}: practice not easiest first (${p.practice.map((id) => `${id} ${byId.get(id)?.difficulty}`).join(", ")})`,
		);
}
for (const w of written.keys())
	if (!planned.some((p) => p.slug === w))
		problems.push(`${w}: written but not in MAP.md`);

const linkedIds = new Set(plans.flatMap((p) => p.practice));
const linkedReading = new Set(plans.flatMap((p) => p.reading));
const unlinked = questions.filter((q) => !linkedIds.has(q.id));
const unread = readingSlugs.filter((s) => !linkedReading.has(s));

console.log(
	`${written.size} written, ${planned.length} in the map. ` +
		`${questions.length - unlinked.length}/${questions.length} questions and ` +
		`${readingSlugs.length - unread.length}/${readingSlugs.length} reading linked.`,
);
if (unlinked.length)
	console.log(
		`\nQuestions no essay links:\n${unlinked.map((q) => `  ${q.id} · ${q.title} (${q.kind}, ${q.topic})`).join("\n")}`,
	);
if (unread.length)
	console.log(`\nReading no essay links:\n  ${unread.join("\n  ")}`);
if (problems.length) {
	console.log(`\nProblems:\n  ${problems.join("\n  ")}`);
	process.exitCode = 1;
}
