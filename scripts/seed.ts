/**
 * Seeds the question bank from questions/questions.md into D1, upserting by
 * id, so it never touches runs or attempts. Questions removed from the file
 * stay in the database (attempts reference them).
 *
 *   bun scripts/seed.ts --local    # the dev database in .wrangler/
 *   bun scripts/seed.ts --remote   # production
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseQuestions } from "../src/lib/questions-md";
import { upsertSql } from "./seed-sql";

const target = process.argv.includes("--remote") ? "--remote" : "--local";
const file =
	process.argv.find((a) => a.endsWith(".md")) ?? "questions/questions.md";

const questions = parseQuestions(readFileSync(file, "utf8"));
if (questions.length === 0) {
	console.error(`No questions found in ${file}`);
	process.exit(1);
}

const sqlFile = join(mkdtempSync(join(tmpdir(), "coding-seed-")), "seed.sql");
writeFileSync(sqlFile, upsertSql(questions));
const result = spawnSync(
	"bunx",
	["wrangler", "d1", "execute", "coding", target, "--yes", "--file", sqlFile],
	{ stdio: "inherit" },
);
if (result.status === 0) {
	const levels = questions.reduce((n, q) => n + q.levels.length, 0);
	console.log(
		`Seeded ${questions.length} questions (${levels} levels) ${target}.`,
	);
}
process.exit(result.status ?? 1);
