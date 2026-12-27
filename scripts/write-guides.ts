/**
 * Writes every question's lesson and every level's guide ahead of time, into
 * questions/guides/<ID>.json, which the site bundles (src/lib/guides.ts).
 * Files are saved after each piece, and pieces already in a file are
 * skipped, so you can stop and run it again.
 *
 *   bun scripts/write-guides.ts --only WRD,TAB     # write those questions
 *   bun scripts/write-guides.ts --limit 3          # the first 3 with gaps
 *   bun scripts/write-guides.ts                    # everything missing
 *
 * It needs ANTHROPIC_API_KEY, from the environment or .dev.vars, and prints
 * the token use and cost at the end.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createGuideWriter } from "../src/lib/guide";
import type { GuideFile } from "../src/lib/guides";
import { createLessonWriter } from "../src/lib/lesson";
import { type ParsedQuestion, parseQuestions } from "../src/lib/questions-md";

// The same folder src/lib/guides.ts bundles. That module can't be imported
// here: import.meta.glob only exists in Vite.
const GUIDES_DIR = "questions/guides";

// Sonnet 5.5, dollars per million tokens.
const PRICE = { input: 2, output: 10 };

const args = process.argv.slice(2);
const flag = (name: string) => {
	const i = args.indexOf(name);
	return i === -1 ? undefined : args[i + 1];
};
const only = flag("--only")?.split(",");
const limit = Number(flag("--limit") ?? Number.POSITIVE_INFINITY);
const concurrency = Number(flag("--concurrency") ?? 4);

const path = (id: string) => join(GUIDES_DIR, `${id}.json`);
function read(id: string): GuideFile {
	return existsSync(path(id))
		? JSON.parse(readFileSync(path(id), "utf8"))
		: { levels: {} };
}
function save(id: string, file: GuideFile) {
	mkdirSync(GUIDES_DIR, { recursive: true });
	writeFileSync(path(id), `${JSON.stringify(file, null, "\t")}\n`);
}

const questions = parseQuestions(
	readFileSync("questions/questions.md", "utf8"),
);

await write();

/** The ANTHROPIC_* settings from .dev.vars, where the app's local dev keeps them. */
function devVars() {
	if (!existsSync(".dev.vars")) return;
	for (const line of readFileSync(".dev.vars", "utf8").split("\n")) {
		const m = line.match(/^\s*(ANTHROPIC_\w+)\s*=\s*(.*?)\s*$/);
		if (m && !process.env[m[1]]) {
			process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
		}
	}
}

async function write() {
	devVars();
	if (!process.env.ANTHROPIC_API_KEY) {
		console.error(
			"Set ANTHROPIC_API_KEY, or add it to .dev.vars, to write guides.",
		);
		process.exit(1);
	}
	const usage = { input: 0, output: 0, calls: 0 };
	const claude = {
		apiKey: process.env.ANTHROPIC_API_KEY,
		baseURL: process.env.ANTHROPIC_BASE_URL,
		workspaceId: process.env.ANTHROPIC_WORKSPACE_ID,
		onUsage: (u: { input_tokens: number; output_tokens: number }) => {
			usage.input += u.input_tokens;
			usage.output += u.output_tokens;
			usage.calls++;
		},
	};
	const writeGuide = createGuideWriter(claude);
	const writeLesson = createLessonWriter(claude);

	const missing = (q: ParsedQuestion) => {
		const file = read(q.id);
		return !file.lesson?.tldr || q.levels.some((l) => !file.levels[l.n]);
	};
	const todo = questions
		.filter((q) => (only ? only.includes(q.id) : true))
		.filter(missing)
		.slice(0, limit);

	// One job per missing piece. Each saves into its question's file as it
	// finishes; JS runs one callback at a time, so read-then-save can't interleave.
	const jobs: { label: string; run: () => Promise<void> }[] = [];
	for (const q of todo) {
		const input = {
			title: q.title,
			kind: q.kind,
			intro: q.intro,
			skills: q.skills,
			levels: q.levels,
		};
		if (!read(q.id).lesson?.tldr) {
			jobs.push({
				label: `${q.id} lesson`,
				run: async () => {
					const lesson = await writeLesson(input);
					const file = read(q.id);
					file.lesson = lesson;
					save(q.id, file);
				},
			});
		}
		for (const l of q.levels) {
			if (read(q.id).levels[l.n]) continue;
			jobs.push({
				label: `${q.id} level ${l.n}`,
				run: async () => {
					const guide = await writeGuide({
						...input,
						level: l.n,
					});
					const file = read(q.id);
					file.levels[l.n] = guide;
					save(q.id, file);
				},
			});
		}
	}

	console.log(
		`${todo.length} questions, ${jobs.length} pieces to write, ${concurrency} at a time.`,
	);
	let done = 0;
	const failed: string[] = [];
	const queue = [...jobs];
	await Promise.all(
		Array.from({ length: concurrency }, async () => {
			for (let job = queue.shift(); job; job = queue.shift()) {
				const start = Date.now();
				try {
					await job.run();
					done++;
					console.log(
						`✓ ${job.label} (${Math.round((Date.now() - start) / 1000)}s) ${done}/${jobs.length}`,
					);
				} catch (err) {
					failed.push(job.label);
					console.error(`✗ ${job.label}: ${err}`);
				}
			}
		}),
	);

	const cost =
		(usage.input * PRICE.input + usage.output * PRICE.output) / 1_000_000;
	console.log(
		`\nWrote ${done} of ${jobs.length}. ${usage.calls} calls: ${usage.input} input and ${usage.output} output tokens, $${cost.toFixed(2)}.`,
	);
	if (usage.calls) {
		console.log(`Average per call: $${(cost / usage.calls).toFixed(3)}.`);
	}
	if (failed.length) {
		console.log(`Failed (run again to retry): ${failed.join(", ")}`);
		process.exit(1);
	}
}
