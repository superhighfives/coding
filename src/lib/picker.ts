import type { Difficulty } from "#/db/schema";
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
 */

export interface PickerQuestion {
	id: string;
	num: number;
	difficulty: Difficulty;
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

	const candidates = bank.filter((q) => !active.has(q.id));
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
