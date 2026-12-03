import { describe, expect, it } from "vitest";
import { SAMPLE_BANK } from "#/test/fixtures";
import { parseQuestions } from "./questions-md";

describe("parseQuestions", () => {
	const qs = parseQuestions(SAMPLE_BANK);

	it("parses every question, ignoring the file header", () => {
		expect(qs.map((q) => q.id)).toEqual(["CTR", "PRS"]);
	});

	it("reads fields, intro and levels", () => {
		const [q] = qs;
		expect(q).toMatchObject({
			num: 1,
			title: "Counter",
			topic: "Hash maps",
			difficulty: "Medium",
			kind: "Build",
			intro: "Build a counter.",
		});
		expect(q.levels.map((l) => [l.n, l.name])).toEqual([
			[1, "Count"],
			[2, "Top"],
		]);
	});

	it("keeps --- inside code fences", () => {
		expect(qs[0].levels[0].prompt).toContain("---");
	});

	it("parses numbered and bulleted hints, joining wrapped lines", () => {
		expect(qs[0].levels[0].hints).toEqual([
			"Use a `Map`.",
			"Default to 0\nwhen missing.",
		]);
		expect(qs[0].levels[1].hints).toEqual(["Sort."]);
	});

	it("rejects bad input with the question id", () => {
		const bad = SAMPLE_BANK.replace(
			"**Difficulty:** Easy",
			"**Difficulty:** Trivial",
		);
		expect(() => parseQuestions(bad)).toThrow(/PRS: difficulty/);
		const missing = SAMPLE_BANK.replace(
			"#### Model answer\nSort by count.",
			"",
		);
		expect(() => parseQuestions(missing)).toThrow(
			/CTR level 2: missing #### Model answer/,
		);
		const misnumbered = SAMPLE_BANK.replace(
			"### Level 2 · Top",
			"### Level 3 · Top",
		);
		expect(() => parseQuestions(misnumbered)).toThrow(/numbered/);
		expect(() => parseQuestions(SAMPLE_BANK + SAMPLE_BANK)).toThrow(
			/duplicate/,
		);
	});
});
