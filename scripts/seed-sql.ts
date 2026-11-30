import type { ParsedQuestion } from "../src/lib/questions-md";

/** One upsert per question, one per line. Runs and attempts are untouched. */
export function upsertSql(qs: ParsedQuestion[], now = Date.now()): string {
	const s = (v: string) => `'${v.replace(/'/g, "''")}'`;
	const updates = [
		"num",
		"title",
		"topic",
		"difficulty",
		"kind",
		"skills",
		"intro",
		"levels",
		"updated_at",
	]
		.map((c) => `${c} = excluded.${c}`)
		.join(", ");
	return qs
		.map((q) => {
			const values = [
				s(q.id),
				q.num,
				s(q.title),
				s(q.topic),
				s(q.difficulty),
				s(q.kind),
				s(JSON.stringify(q.skills)),
				s(q.intro),
				s(JSON.stringify(q.levels)),
				now,
			].join(", ");
			return `INSERT INTO questions (id, num, title, topic, difficulty, kind, skills, intro, levels, updated_at) VALUES (${values}) ON CONFLICT(id) DO UPDATE SET ${updates};`;
		})
		.join("\n");
}
