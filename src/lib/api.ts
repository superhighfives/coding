import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
	attempts,
	type Feedback,
	type GuideStep,
	type HelpUse,
	messages,
	runs,
} from "#/db/schema";
import { verifyAccess } from "./access";
import { bankIndex, metaByNum, questionById } from "./bank";
import { appDeps } from "./context";
import { essaySends, sendDaily } from "./daily";
import {
	ESSAYS,
	essayLinks,
	essaysOfKind,
	pickEssay,
	withEssayPreviews,
} from "./essays";
import { type Tier, tierFor, tierForCount } from "./fading";
import { guideForLevel } from "./guides";
import { markdownToHtml } from "./highlight";
import {
	askTutor,
	currentSkillCounts,
	guideFor,
	nextStep,
	noteHelp,
} from "./learn";
import { bestScore } from "./picker";
import { difficultyRank, SKILLS } from "./questions-md";
import { primaryReading, READINGS, TRACKS } from "./reading";
import {
	activeRunFor,
	advance,
	clearActiveRun,
	getDaily,
	getFocus,
	loadRun,
	type Run,
	revealAnswer,
	revealHint,
	setDaily,
	setFocus,
	startRun,
	submit,
} from "./runs";
import { stageFiles } from "./ticket-files";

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
		const bank = bankIndex();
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
				levels: q.levelCount,
				best: bestScore(mine),
				runs: mine.length,
				active: active ? { level: active.level } : null,
			};
		});
		const latest = allRuns[0];
		const today = latest
			? (rows.find((r) => r.id === latest.questionId) ?? null)
			: null;
		const counts = await currentSkillCounts({ db });
		const used = new Set(bank.flatMap((q) => q.skills));
		const skills = SKILLS.filter((s) => used.has(s)).map((s) => ({
			skill: s,
			solid: counts.get(s) ?? 0,
			tier: tierForCount(counts.get(s) ?? 0),
			read: primaryReading(s)?.slug ?? null,
		}));
		return { today, bank: rows, skills };
	});

/** What the daily email sends, and the essay it sends next if it sends essays. */
export const getDailyEmail = createServerFn({ method: "GET" })
	.middleware([access])
	.handler(async () => {
		const { db } = appDeps();
		const daily = await getDaily({ db });
		const focus = await getFocus({ db });
		const nextEssay =
			daily === "essays"
				? (pickEssay(essaysOfKind(focus), await essaySends(db))?.essay ?? null)
				: null;
		return {
			daily,
			focus,
			nextEssay: nextEssay && {
				slug: nextEssay.slug,
				title: nextEssay.title,
				minutes: nextEssay.minutes,
			},
			now: Date.now(),
		};
	});

/**
 * Sets what the daily email sends: essays or questions, of one kind (null for
 * any kind).
 */
export const chooseDaily = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) =>
		z
			.object({
				daily: z.enum(["essays", "questions"]),
				focus: z.enum(["UI", "Build", "Classic"]).nullable(),
			})
			.parse(d),
	)
	.handler(async ({ data }) => {
		const deps = appDeps();
		await setFocus(deps, data.focus);
		await setDaily(deps, data.daily);
	});

export const getReadingIndex = createServerFn({ method: "GET" })
	.middleware([access])
	.handler(() =>
		TRACKS.map((t) => ({
			...t,
			pieces: READINGS.filter((r) => r.track === t.id).map((r) => ({
				slug: r.slug,
				title: r.title,
				summary: r.summary,
				skills: r.skills,
				// About 200 words a minute, as the essays' **Minutes:** assume.
				minutes: Math.max(1, Math.round(r.body.split(/\s+/).length / 200)),
			})),
		})),
	);

/** One piece, the next one in its track, and the questions that use its skills. */
export const getReading = createServerFn({ method: "GET" })
	.middleware([access])
	.validator((slug: unknown) =>
		z
			.string()
			.regex(/^[a-z0-9-]+$/)
			.parse(slug),
	)
	.handler(async ({ data: slug }) => {
		const at = READINGS.findIndex((r) => r.slug === slug);
		if (at === -1) return null;
		const piece = READINGS[at];
		const after = READINGS[at + 1];
		const next = after?.track === piece.track ? after : null;
		const track = TRACKS.find((t) => t.id === piece.track);

		const { db } = appDeps();
		const bank = piece.skills.length
			? bankIndex()
					.filter((q) => q.skills.some((s) => piece.skills.includes(s)))
					.sort(
						(a, b) =>
							difficultyRank(a.difficulty) - difficultyRank(b.difficulty),
					)
			: [];
		const theirRuns = bank.length
			? await db
					.select()
					.from(runs)
					.where(
						inArray(
							runs.questionId,
							bank.map((q) => q.id),
						),
					)
			: [];
		return {
			title: piece.title,
			summary: piece.summary,
			skills: piece.skills,
			// Highlighted here so the browser never loads the parser.
			html: markdownToHtml(piece.body),
			trackName: track?.name ?? piece.track,
			next: next ? { slug: next.slug, title: next.title } : null,
			questions: bank.map((q) => ({
				id: q.id,
				title: q.title,
				difficulty: q.difficulty,
				best: bestScore(theirRuns.filter((r) => r.questionId === q.id)),
			})),
		};
	});

export const getEssayIndex = createServerFn({ method: "GET" })
	.middleware([access])
	.handler(async () => {
		const { db } = appDeps();
		const sends = await essaySends(db);
		const daily = await getDaily({ db });
		const next =
			daily === "essays"
				? pickEssay(essaysOfKind(await getFocus({ db })), sends)?.essay.slug
				: undefined;
		return ESSAYS.map((e) => ({
			slug: e.slug,
			title: e.title,
			dek: e.dek,
			minutes: e.minutes,
			kind: e.kind,
			sentAt: sends.get(e.slug) ?? null,
			next: e.slug === next,
		}));
	});

/** One essay, the next in order, and what it points to, with your best scores. */
export const getEssay = createServerFn({ method: "GET" })
	.middleware([access])
	.validator((slug: unknown) =>
		z
			.string()
			.regex(/^[a-z0-9-]+$/)
			.parse(slug),
	)
	.handler(async ({ data: slug }) => {
		const at = ESSAYS.findIndex((e) => e.slug === slug);
		if (at === -1) return null;
		const essay = ESSAYS[at];
		const next = ESSAYS[at + 1];
		const links = essayLinks(essay);
		const ids = links.practice.map((q) => q.id);
		const theirRuns = ids.length
			? await appDeps()
					.db.select()
					.from(runs)
					.where(inArray(runs.questionId, ids))
			: [];
		return {
			title: essay.title,
			dek: essay.dek,
			minutes: essay.minutes,
			// Highlighted here so the browser never loads the parser.
			short: markdownToHtml(essay.tldr),
			html: withEssayPreviews(markdownToHtml(essay.body), essay.slug),
			reading: links.reading,
			practice: links.practice.map((q) => ({
				...q,
				best: bestScore(theirRuns.filter((r) => r.questionId === q.id)),
			})),
			next: next ? { slug: next.slug, title: next.title } : null,
		};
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

/**
 * Questions have 3-letter ids, such as "KVS". They used to be "Q19", and the
 * number was the question's place in the bank, which `num` still is. So links
 * in old emails still find their question; the page redirects to the new id.
 */
export const getQuestion = createServerFn({ method: "GET" })
	.middleware([access])
	.validator((id: unknown) =>
		z
			.string()
			.regex(/^([A-Za-z]{3}|Q\d+)$/)
			.parse(id),
	)
	.handler(async ({ data }) => {
		const deps = appDeps();
		const old = data.match(/^Q(\d+)$/);
		const q = await questionById(
			old ? (metaByNum(Number(old[1]))?.id ?? "") : data.toUpperCase(),
		);
		if (!q) return null;
		const id = q.id;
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
			// One piece per skill, so a three-skill question gets at most three links.
			reading: [
				...new Map(
					q.skills
						.map(primaryReading)
						.filter((r) => r !== undefined)
						.map((r) => [r.slug, { slug: r.slug, title: r.title }]),
				).values(),
			],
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
	const guide = await guideForLevel(q.id, run.level);
	const opened = help.steps ?? 0;
	const chat = await db
		.select()
		.from(messages)
		.where(and(eq(messages.runId, run.id), eq(messages.level, run.level)))
		.orderBy(asc(messages.id));
	return {
		level: run.level,
		help,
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
			.regex(/^[A-Z]{3}$/)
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

/** Deletes a question's run in progress, from "In progress" on the home page. */
export const clearProgress = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) =>
		z
			.string()
			.regex(/^[A-Z0-9]+$/)
			.parse(d),
	)
	.handler(async ({ data: questionId }) => ({
		cleared: await clearActiveRun(appDeps(), questionId),
	}));

export const skipLevel = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) => RunInput.parse(d))
	.handler(async ({ data }) => {
		const { deps, run, question } = await activeRun(data.runId);
		return { outcome: await advance(deps, run, question) };
	});

/**
 * The mockup for a UI ticket's current level: the codebase with every model
 * answer up to and including this level applied. The page renders it, the way
 * an interview gives you a Figma frame. It holds the model answer's code, so
 * the page never shows it as text.
 */
export const getMockup = createServerFn({ method: "GET" })
	.middleware([access])
	.validator((d: unknown) => RunInput.parse(d))
	.handler(async ({ data }) => {
		const found = await loadRun(appDeps(), { id: data.runId });
		if (found?.question.kind !== "UI") return null;
		const { run, question } = found;
		const upTo = run.status === "done" ? question.levels.length : run.level;
		return stageFiles(
			question.intro,
			question.levels.slice(0, upTo).map((l) => l.answer),
		);
	});

export const emailMeOne = createServerFn({ method: "POST" })
	.middleware([access])
	.handler(async () => sendDaily(appDeps()));

/** Opens the primer or starter code. */
export const openHelp = createServerFn({ method: "POST" })
	.middleware([access])
	.validator((d: unknown) =>
		RunInput.extend({ part: z.enum(["primer", "starter"]) }).parse(d),
	)
	.handler(async ({ data }) => {
		const { deps, run, question } = await activeRun(data.runId);
		const guide = await guideFor(question, run.level);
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
