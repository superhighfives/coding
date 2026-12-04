import { describe, expect, it } from "vitest";
import {
	levelTimes,
	type PickerQuestion,
	type PickerRun,
	pickNext,
	runScore,
} from "./picker";

const bank: PickerQuestion[] = [
	{ id: "Q01", num: 1, difficulty: "Hard" },
	{ id: "Q02", num: 2, difficulty: "Easy" },
	{ id: "Q03", num: 3, difficulty: "Medium" },
	{ id: "Q04", num: 4, difficulty: "Easy" },
];
const run = (
	questionId: string,
	score: number | null,
	startedAt: number,
	status: PickerRun["status"] = "done",
): PickerRun => ({ questionId, score, startedAt, status });

describe("pickNext", () => {
	it("sends unseen questions easiest first, then by id", () => {
		expect(pickNext(bank, [])).toBe("Q02");
		expect(pickNext(bank, [run("Q02", 5, 1)])).toBe("Q04");
		expect(pickNext(bank, [run("Q02", 5, 1), run("Q04", 5, 2)])).toBe("Q03");
	});

	it("sends the foundations track before everything else", () => {
		expect(
			pickNext([...bank, { id: "Q65", num: 65, difficulty: "Intro" }], []),
		).toBe("Q65");
	});

	it("picks only the focus kind while one is free", () => {
		const focused: PickerQuestion[] = [
			...bank,
			{ id: "Q09", num: 9, difficulty: "Hard", kind: "UI" },
		];
		expect(pickNext(focused, [], "UI")).toBe("Q09");
		expect(pickNext(focused, [run("Q09", 5, 1)], "UI")).toBe("Q09");
		expect(pickNext(focused, [run("Q09", null, 1, "active")], "UI")).toBe(
			"Q02",
		);
		expect(pickNext(focused, [], null)).toBe("Q02");
	});

	it("then brings back the lowest best score", () => {
		const history = [
			run("Q01", 4, 1),
			run("Q02", 2, 2),
			run("Q02", 3.5, 5),
			run("Q03", 3, 3),
			run("Q04", 5, 4),
		];
		expect(pickNext(bank, history)).toBe("Q03"); // Q02's best is 3.5
	});

	it("counts never-scored runs as 0 and breaks ties by oldest", () => {
		const history = [
			run("Q01", null, 9),
			run("Q02", 0, 1),
			run("Q03", 4, 3),
			run("Q04", 5, 4),
		];
		expect(pickNext(bank, history)).toBe("Q02");
	});

	it("skips questions in progress", () => {
		expect(pickNext(bank, [run("Q02", null, 1, "active")])).toBe("Q04");
		const allActive = bank.map((q, i) => run(q.id, null, i, "active"));
		expect(pickNext(bank, allActive)).toBeNull();
	});
});

describe("runScore", () => {
	it("averages the best per level, unreached levels counting 0", () => {
		expect(
			runScore(4, [
				{ level: 1, score: 5 },
				{ level: 2, score: 4 },
				{ level: 3, score: 2 },
				{ level: 4, score: 3 },
			]),
		).toBe(3.5);
		expect(
			runScore(4, [
				{ level: 1, score: 2 },
				{ level: 1, score: 4 },
			]),
		).toBe(1);
		expect(runScore(1, [])).toBeNull();
	});
});

describe("levelTimes", () => {
	const min = 60_000;
	const at = (level: number, score: number, minutes: number) => ({
		level,
		score,
		createdAt: minutes * min,
	});

	it("times each level from the one before, using its first pass", () => {
		expect(
			levelTimes(0, 4, [
				at(1, 2, 5), // a fail doesn't count
				at(1, 4, 9),
				at(1, 5, 12), // nor a later pass
				at(2, 3, 20),
			]),
		).toEqual([9 * min, 11 * min, null, null]);
	});

	it("ignores attempts from before the session started", () => {
		expect(levelTimes(30 * min, 2, [at(1, 5, 10), at(1, 4, 40)])).toEqual([
			10 * min,
			null,
		]);
	});
});
