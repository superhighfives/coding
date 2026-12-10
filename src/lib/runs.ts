import { and, desc, eq } from "drizzle-orm";
import type { Db } from "#/db";
import {
	attempts,
	emails,
	type Feedback,
	messages,
	runs,
	settings,
} from "#/db/schema";
import { bankIndex, type Question, questionById } from "./bank";
import { helpLevel } from "./fading";
import type { Grader } from "./grader";
import { PASS_SCORE, pickNext, runScore } from "./picker";
import type { Kind } from "./questions-md";

/**
 * A run's lifecycle, shared by the email and web sides: start a question,
 * submit an answer to the current level, ask for a hint or the model answer,
 * or skip ahead. Everything takes its dependencies explicitly so tests can
 * pass a fake grader and clock.
 */

export interface Store {
	db: Db;
	now?: () => number;
}

export interface Deps extends Store {
	grade: Grader;
}

export type Run = typeof runs.$inferSelect;
export type { Question };

export type Outcome =
	| { kind: "retry" }
	| { kind: "advance"; next: number }
	| { kind: "finished"; score: number };

const now = (d: Store) => (d.now ? d.now() : Date.now());

export function newToken(): string {
	const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
	const bytes = crypto.getRandomValues(new Uint8Array(6));
	return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/** Picks the next question and starts a run on it. Null if none is free. */
export async function startNext(
	d: Store,
): Promise<{ run: Run; question: Question } | null> {
	const [id] = await upcoming(d, 1);
	return id ? startRun(d, id) : null;
}

/**
 * The ids of the next `count` questions to go out, in order, if each one is
 * started in turn and nothing else changes. Fewer if the bank runs out.
 */
export async function upcoming(d: Store, count: number): Promise<string[]> {
	const bank = bankIndex();
	const history = (
		await d.db
			.select({
				questionId: runs.questionId,
				status: runs.status,
				score: runs.score,
				startedAt: runs.startedAt,
			})
			.from(runs)
	).map((h) => ({ ...h, startedAt: h.startedAt.getTime() }));
	const focus = await getFocus(d);
	const ids: string[] = [];
	while (ids.length < count) {
		const id = pickNext(bank, history, focus);
		if (!id) break;
		ids.push(id);
		history.push({
			questionId: id,
			status: "active",
			score: null,
			startedAt: now(d),
		});
	}
	return ids;
}

/** The kind of question to send, set on the home page. Null for any. */
export async function getFocus(d: Store): Promise<Kind | null> {
	const row = await d.db.query.settings.findFirst();
	return row?.focus ?? null;
}

export async function setFocus(d: Store, focus: Kind | null): Promise<void> {
	await d.db
		.insert(settings)
		.values({ id: 1, focus })
		.onConflictDoUpdate({ target: settings.id, set: { focus } });
}

export type Daily = "essays" | "questions";

/** What the daily email sends, set on the home page. Essays by default. */
export async function getDaily(d: Store): Promise<Daily> {
	const row = await d.db.query.settings.findFirst();
	return row?.daily ?? "essays";
}

export async function setDaily(d: Store, daily: Daily): Promise<void> {
	await d.db
		.insert(settings)
		.values({ id: 1, daily })
		.onConflictDoUpdate({ target: settings.id, set: { daily } });
}

export async function startRun(
	d: Store,
	questionId: string,
): Promise<{ run: Run; question: Question }> {
	const question = await questionById(questionId);
	if (!question) throw new Error(`No question ${questionId}`);
	const [run] = await d.db
		.insert(runs)
		.values({ questionId, token: newToken(), startedAt: new Date(now(d)) })
		.returning();
	return { run, question };
}

/**
 * Clears a question's progress: deletes its active run with the attempts,
 * tutor messages and email links that point at it, in one batch. Earlier
 * finished runs stay. False if the question has no active run.
 */
export async function clearActiveRun(
	d: Store,
	questionId: string,
): Promise<boolean> {
	const run = await activeRunFor(d, questionId);
	if (!run) return false;
	await d.db.batch([
		d.db.delete(attempts).where(eq(attempts.runId, run.id)),
		d.db.delete(messages).where(eq(messages.runId, run.id)),
		d.db.delete(emails).where(eq(emails.runId, run.id)),
		d.db.delete(runs).where(eq(runs.id, run.id)),
	]);
	return true;
}

export async function loadRun(
	d: Store,
	where: { id: number } | { token: string },
): Promise<{ run: Run; question: Question } | null> {
	const run = await d.db.query.runs.findFirst({
		where: "id" in where ? eq(runs.id, where.id) : eq(runs.token, where.token),
	});
	if (!run) return null;
	const question = await questionById(run.questionId);
	if (!question) return null;
	return { run, question };
}

/** The active run for a question, if there is one. */
export async function activeRunFor(
	d: Store,
	questionId: string,
): Promise<Run | null> {
	const run = await d.db.query.runs.findFirst({
		where: and(eq(runs.questionId, questionId), eq(runs.status, "active")),
		orderBy: desc(runs.startedAt),
	});
	return run ?? null;
}

/** Grades an answer to the run's current level and moves the run on if it passed. */
export async function submit(
	d: Deps,
	run: Run,
	question: Question,
	answer: string,
	source: "email" | "web",
): Promise<{ feedback: Feedback; level: number; outcome: Outcome }> {
	if (run.status !== "active")
		throw new Error("That question is already finished.");
	const level = run.level;
	const previous = await d.db.query.attempts.findFirst({
		where: and(eq(attempts.runId, run.id), eq(attempts.level, level)),
		orderBy: desc(attempts.createdAt),
	});
	const feedback = await d.grade({
		title: question.title,
		kind: question.kind,
		intro: question.intro,
		levels: question.levels,
		level,
		answer,
		hintsShown: run.hintsShown[level] ?? 0,
		answerShown: run.answersShown[level] ?? false,
		previous: previous
			? { answer: previous.answer, score: previous.score }
			: undefined,
	});
	await d.db.insert(attempts).values({
		runId: run.id,
		level,
		answer,
		score: feedback.score,
		feedback,
		source,
		help: helpLevel(run.help[level], run.hintsShown[level] ?? 0),
		createdAt: new Date(now(d)),
	});
	const outcome =
		feedback.score >= PASS_SCORE
			? await advance(d, run, question)
			: { kind: "retry" as const };
	if (outcome.kind === "retry") await rescore(d, run, question);
	return { feedback, level, outcome };
}

/** Moves to the next level, or finishes the run after the last one. */
export async function advance(
	d: Store,
	run: Run,
	question: Question,
): Promise<Outcome> {
	const total = question.levels.length;
	if (run.level >= total) {
		const score = (await rescore(d, run, question)) ?? 0;
		await d.db
			.update(runs)
			.set({ status: "done", finishedAt: new Date(now(d)), score })
			.where(eq(runs.id, run.id));
		return { kind: "finished", score };
	}
	const next = run.level + 1;
	await d.db.update(runs).set({ level: next }).where(eq(runs.id, run.id));
	await rescore(d, { ...run, level: next }, question);
	return { kind: "advance", next };
}

async function rescore(d: Store, run: Run, question: Question) {
	const rows = await d.db
		.select({ level: attempts.level, score: attempts.score })
		.from(attempts)
		.where(eq(attempts.runId, run.id));
	const score = runScore(question.levels.length, rows);
	await d.db.update(runs).set({ score }).where(eq(runs.id, run.id));
	return score;
}

/** Shows one more hint for the current level. Returns how many are now shown. */
export async function revealHint(d: Store, run: Run, question: Question) {
	const total = question.levels[run.level - 1].hints.length;
	const shown = Math.min((run.hintsShown[run.level] ?? 0) + 1, total + 1);
	await d.db
		.update(runs)
		.set({
			hintsShown: { ...run.hintsShown, [run.level]: Math.min(shown, total) },
		})
		.where(eq(runs.id, run.id));
	return shown;
}

/** Marks the current level's model answer as seen (later attempts cap at 3). */
export async function revealAnswer(d: Store, run: Run) {
	await d.db
		.update(runs)
		.set({ answersShown: { ...run.answersShown, [run.level]: true } })
		.where(eq(runs.id, run.id));
}
