import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { attempts, type Feedback, questions, runs } from "#/db/schema";
import { verifyAccess } from "./access";
import { appDeps } from "./context";
import { sendDaily } from "./daily";
import { bestScore } from "./picker";
import {
	activeRunFor,
	advance,
	loadRun,
	type Run,
	revealAnswer,
	revealHint,
	startRun,
	submit,
} from "./runs";

/**
 * Server functions behind the web view. Every one goes through `access`, which
 * checks the Cloudflare Access token (skipped under `vite dev`).
 */

const access = createMiddleware({ type: "function" }).server(
	async ({ next }) => {
		if (!import.meta.env.DEV) {
			const { env } = appDeps();
			const email = await verifyAccess(
				getRequest().headers.get("cf-access-jwt-assertion"),
				{
					teamDomain: env.ACCESS_TEAM_DOMAIN,
					aud: env.ACCESS_AUD,
					owner: env.OWNER_EMAIL,
				},
			);
			if (!email) throw new Error("Not signed in through Cloudflare Access.");
		}
		return next();
	},
);

export interface BankRow {
	id: string;
	title: string;
	topic: string;
	difficulty: string;
	kind: string;
	levels: number;
	best: number | null;
	runs: number;
	active: { level: number } | null;
}

export const getOverview = createServerFn({ method: "GET" })
	.middleware([access])
	.handler(async () => {
		const { db } = appDeps();
		const bank = await db.select().from(questions).orderBy(questions.num);
		const allRuns = await db.select().from(runs).orderBy(desc(runs.startedAt));
		const rows: BankRow[] = bank.map((q) => {
			const mine = allRuns.filter((r) => r.questionId === q.id);
			const active = mine.find((r) => r.status === "active");
			return {
				id: q.id,
				title: q.title,
				topic: q.topic,
				difficulty: q.difficulty,
				kind: q.kind,
				levels: q.levels.length,
				best: bestScore(mine),
				runs: mine.length,
				active: active ? { level: active.level } : null,
			};
		});
		const latest = allRuns[0];
		const today = latest
			? (rows.find((r) => r.id === latest.questionId) ?? null)
			: null;
		const done = rows.filter((r) => r.best !== null).length;
		return { today, bank: rows, done };
	});

export interface VisibleLevel {
	n: number;
	name: string;
	prompt: string;
	hints: string[]; // only the ones shown
	totalHints: number;
	answer: string | null; // only once passed, skipped or revealed
}

export interface AttemptRow {
	id: number;
	runId: number;
	level: number;
	answer: string;
	score: number;
	feedback: Feedback;
	source: string;
	createdAt: number;
}

export const getQuestion = createServerFn({ method: "GET" })
	.middleware([access])
	.validator((id: unknown) =>
		z
			.string()
			.regex(/^Q\d+$/)
			.parse(id),
	)
	.handler(async ({ data: id }) => {
		const deps = appDeps();
		const q = await deps.db.query.questions.findFirst({
			where: eq(questions.id, id),
		});
		if (!q) return null;
		const mine = await deps.db
			.select()
			.from(runs)
			.where(eq(runs.questionId, id))
			.orderBy(desc(runs.startedAt));
		const active = mine.find((r) => r.status === "active") ?? null;
		const shown = active ?? mine[0] ?? null;
		const rows = mine.length
			? await deps.db
					.select()
					.from(attempts)
					.where(
						inArray(
							attempts.runId,
							mine.map((r) => r.id),
						),
					)
					.orderBy(desc(attempts.createdAt))
			: [];
		return {
			id: q.id,
			title: q.title,
			topic: q.topic,
			difficulty: q.difficulty,
			kind: q.kind,
			intro: q.intro,
			totalLevels: q.levels.length,
			levelNames: q.levels.map((l) => l.name),
			best: bestScore(mine),
			run: shown
				? {
						id: shown.id,
						status: shown.status,
						level: shown.level,
						score: shown.score,
						token: shown.token,
					}
				: null,
			levels: shown ? visibleLevels(q, shown) : [],
			attempts: rows.map(
				(a): AttemptRow => ({ ...a, createdAt: a.createdAt.getTime() }),
			),
		};
	});

export type QuestionView = NonNullable<Awaited<ReturnType<typeof getQuestion>>>;

function visibleLevels(
	q: {
		levels: {
			n: number;
			name: string;
			prompt: string;
			hints: string[];
			answer: string;
		}[];
	},
	run: Run,
): VisibleLevel[] {
	const upTo = run.status === "done" ? q.levels.length : run.level;
	return q.levels.slice(0, upTo).map((l) => {
		const past = run.status === "done" || l.n < run.level;
		return {
			n: l.n,
			name: l.name,
			prompt: l.prompt,
			hints: past ? l.hints : l.hints.slice(0, run.hintsShown[l.n] ?? 0),
			totalHints: l.hints.length,
			answer: past || run.answersShown[l.n] ? l.answer : null,
		};
	});
}

const RunInput = z.object({ runId: z.number().int() });

async function activeRun(runId: number) {
	const deps = appDeps();
	const found = await loadRun(deps, { id: runId });
	if (!found) throw new Error("No such run.");
	if (found.run.status !== "active") throw new Error("That run is finished.");
	return { deps, ...found };
}

/** Starts a question from the web (or returns the one already in progress). */
export const startQuestion = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((id: unknown) =>
		z
			.string()
			.regex(/^Q\d+$/)
			.parse(id),
	)
	.handler(async ({ data: id }) => {
		const deps = appDeps();
		const existing = await activeRunFor(deps, id);
		if (existing) return { runId: existing.id };
		const { run } = await startRun(deps, id);
		return { runId: run.id };
	});

export const submitAnswer = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) =>
		RunInput.extend({ answer: z.string().trim().min(1).max(50_000) }).parse(d),
	)
	.handler(async ({ data }) => {
		const { deps, run, question } = await activeRun(data.runId);
		const result = await submit(deps, run, question, data.answer, "web");
		return { score: result.feedback.score, outcome: result.outcome };
	});

export const showHint = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) => RunInput.parse(d))
	.handler(async ({ data }) => {
		const { deps, run, question } = await activeRun(data.runId);
		return { shown: await revealHint(deps, run, question) };
	});

export const showAnswer = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) => RunInput.parse(d))
	.handler(async ({ data }) => {
		const { deps, run } = await activeRun(data.runId);
		await revealAnswer(deps, run);
		return { ok: true };
	});

export const skipLevel = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) => RunInput.parse(d))
	.handler(async ({ data }) => {
		const { deps, run, question } = await activeRun(data.runId);
		return { outcome: await advance(deps, run, question) };
	});

export const emailMeOne = createServerFn({ method: "POST" })
	.middleware([access])
	.handler(async () => sendDaily(appDeps()));
