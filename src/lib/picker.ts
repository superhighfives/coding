import type { Difficulty, Kind } from "#/db/schema";
import { difficultyRank } from "./questions-md";

/**
 * Which question goes out next. Pure, so it's easy to test:
 *
 * 1. Every question once: easiest first, then by id.
 * 2. Then the ones you've done worst on come back: lowest best score first,
 *    ties going to the one you saw longest ago.
 *
 * Questions with a run still in progress are skipped, so you never get the
 * same question twice at once.
 *
 * While FOCUS is set, only questions of that kind are picked, by the same
 * rules, until none is free. Set it to null to use the whole bank again.
 */

/** UI tickets, to prepare for a UI mock-up interview. */
export const FOCUS: Kind | null = "UI";

export interface PickerQuestion {
	id: string;
	num: number;
	difficulty: Difficulty;
	kind?: Kind;
}

export interface PickerRun {
	questionId: string;
	status: "active" | "done";
	score: number | null;
	startedAt: number;
}

export function pickNext(
	bank: PickerQuestion[],
	history: PickerRun[],
	focus: Kind | null = FOCUS,
): string | null {
	const active = new Set(
		history.filter((r) => r.status === "active").map((r) => r.questionId),
	);
	const byQuestion = new Map<string, PickerRun[]>();
	for (const r of history) {
		const list = byQuestion.get(r.questionId) ?? [];
		list.push(r);
		byQuestion.set(r.questionId, list);
	}

	const free = bank.filter((q) => !active.has(q.id));
	const focused = free.filter((q) => q.kind === focus);
	const candidates = focused.length ? focused : free;
	if (candidates.length === 0) return null;

	const unseen = candidates
		.filter((q) => !byQuestion.has(q.id))
		.sort(
			(a, b) =>
				difficultyRank(a.difficulty) - difficultyRank(b.difficulty) ||
				a.num - b.num,
		);
	if (unseen.length) return unseen[0].id;

	const ranked = candidates
		.map((q) => {
			const runs = byQuestion.get(q.id) ?? [];
			return {
				id: q.id,
				best: bestScore(runs) ?? 0,
				last: Math.max(...runs.map((r) => r.startedAt)),
			};
		})
		.sort((a, b) => a.best - b.best || a.last - b.last);
	return ranked[0].id;
}

/** Best score across runs, or null if nothing's been scored yet. */
export function bestScore(runs: Pick<PickerRun, "score">[]): number | null {
	const scores = runs
		.map((r) => r.score)
		.filter((s): s is number => s !== null);
	return scores.length ? Math.max(...scores) : null;
}

/**
 * A run's score: the average of your best score on each level, with levels you
 * never reached counting as 0. Finishing matters as much as doing well.
 */
export function runScore(
	totalLevels: number,
	attempts: { level: number; score: number }[],
): number | null {
	if (attempts.length === 0) return null;
	const best = new Map<number, number>();
	for (const a of attempts)
		best.set(a.level, Math.max(best.get(a.level) ?? 0, a.score));
	let sum = 0;
	for (let n = 1; n <= totalLevels; n++) sum += best.get(n) ?? 0;
	return Math.round((sum / totalLevels) * 10) / 10;
}

/** A level unlocks the next one at this score or above. */
export const PASS_SCORE = 3;

/**
 * How long each level took in an interview-mode session, in ms: from the
 * end of the level before (or the start) to the first passing attempt. Null
 * for a level not passed since the start, such as one skipped or not reached.
 * A skipped level's time counts towards the next level passed.
 */
export function levelTimes(
	startedAt: number,
	totalLevels: number,
	attempts: { level: number; score: number; createdAt: number }[],
): (number | null)[] {
	const times: (number | null)[] = [];
	let from = startedAt;
	for (let n = 1; n <= totalLevels; n++) {
		const passed = attempts
			.filter(
				(a) => a.level === n && a.score >= PASS_SCORE && a.createdAt >= from,
			)
			.map((a) => a.createdAt);
		if (!passed.length) {
			times.push(null);
			continue;
		}
		const at = Math.min(...passed);
		times.push(at - from);
		from = at;
	}
	return times;
}
