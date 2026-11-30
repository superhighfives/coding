import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
	attempts,
	type Feedback,
	type GuideStep,
	guides,
	type HelpUse,
	messages,
	questions,
	runs,
} from "#/db/schema";
import { verifyAccess } from "./access";
import { appDeps } from "./context";
import { sendDaily } from "./daily";
import { type Tier, tierFor, tierForCount } from "./fading";
import {
	askTutor,
	currentSkillCounts,
	guideFor,
	nextStep,
	noteHelp,
} from "./learn";
import { bestScore } from "./picker";
import { SKILLS } from "./questions-md";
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
	skills: string[];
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
				skills: q.skills,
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
		const counts = await currentSkillCounts({ db });
		const used = new Set(bank.flatMap((q) => q.skills));
		const skills = SKILLS.filter((s) => used.has(s)).map((s) => ({
			skill: s,
			solid: counts.get(s) ?? 0,
			tier: tierForCount(counts.get(s) ?? 0),
		}));
		return { today, bank: rows, done, skills };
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
		const learning = active ? await learningState(deps.db, q, active) : null;
		const tier = tierFor(q.skills, await currentSkillCounts(deps));
		return {
			tier,
			learning,
			skills: q.skills,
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

export interface LearningState {
	level: number;
	help: HelpUse;
	written: boolean; // has the guide for this level been written yet
	primer: string | null; // once opened
	starter: string | null; // once opened
	totalSteps: number | null;
	stepsOpened: number; // total + 1 once every step's reasoning is shown
	steps: (GuideStep & { revealed: boolean })[]; // opened so far
	messages: { role: "you" | "tutor"; content: string; createdAt: number }[];
}

/** What's been opened on the active run's current level. Nothing unopened leaks. */
async function learningState(
	db: ReturnType<typeof appDeps>["db"],
	q: { id: string },
	run: Run,
): Promise<LearningState> {
	const help = run.help[run.level] ?? {};
	const guide = await db.query.guides.findFirst({
		where: and(eq(guides.questionId, q.id), eq(guides.level, run.level)),
	});
	const opened = help.steps ?? 0;
	const chat = await db
		.select()
		.from(messages)
		.where(and(eq(messages.runId, run.id), eq(messages.level, run.level)))
		.orderBy(asc(messages.id));
	return {
		level: run.level,
		help,
		written: !!guide,
		primer: guide && help.primer ? guide.primer : null,
		starter: guide && help.starter ? guide.starter : null,
		totalSteps: guide ? guide.steps.length : null,
		stepsOpened: opened,
		steps: guide
			? guide.steps
					.slice(0, opened)
					.map((st, i) => ({ ...st, revealed: i < opened - 1 }))
			: [],
		messages: chat.map((m) => ({
			role: m.role,
			content: m.content,
			createdAt: m.createdAt.getTime(),
		})),
	};
}

export type { Tier };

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

/** Opens the primer or starter code (writing the guide if it's the first time). */
export const openHelp = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) =>
		RunInput.extend({ part: z.enum(["primer", "starter"]) }).parse(d),
	)
	.handler(async ({ data }) => {
		const { deps, run, question } = await activeRun(data.runId);
		const guide = await guideFor(deps, question, run.level);
		await noteHelp(deps, run, (u) => ({ ...u, [data.part]: true }));
		return { text: data.part === "primer" ? guide.primer : guide.starter };
	});

/** Reveals the current step's reasoning and opens the next step. */
export const openStep = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) => RunInput.parse(d))
	.handler(async ({ data }) => {
		const { deps, run, question } = await activeRun(data.runId);
		const r = await nextStep(deps, run, question);
		return { opened: r.opened, total: r.total };
	});

export const talkToTutor = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) =>
		RunInput.extend({
			text: z.string().trim().min(1).max(4000),
			draft: z.string().max(50_000).optional(),
		}).parse(d),
	)
	.handler(async ({ data }) => {
		const { deps, run, question } = await activeRun(data.runId);
		return {
			reply: await askTutor(deps, run, question, data.text, "web", data.draft),
		};
	});
