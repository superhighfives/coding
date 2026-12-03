import { describe, expect, it } from "vitest";
import { SAMPLE_BANK } from "#/test/fixtures";
import { createGrader, describeForGrader } from "./grader";
import { parseQuestions } from "./questions-md";

const [q] = parseQuestions(SAMPLE_BANK);
const input = {
	title: q.title,
	kind: q.kind,
	intro: q.intro,
	levels: q.levels,
	level: 1,
	answer: "const counts = new Map();",
	hintsShown: 1,
	answerShown: false,
};

describe("grader", () => {
	it("gives Claude the level, its model answer, and only the names of later levels", () => {
		const text = describeForGrader(input);
		expect(text).toContain("Level 1 of 2 · Count (grade this level)");
		expect(text).toContain("const m = new Map");
		expect(text).toContain("Level 2 · Top");
		expect(text).not.toContain("Return the top word.");
		expect(text).toContain("<answer>\nconst counts = new Map();\n</answer>");
		expect(text).toContain("Hints shown for this level: 1 of 2");
	});

	it("includes earlier levels and the previous attempt when grading later", () => {
		const text = describeForGrader({
			...input,
			level: 2,
			previous: { answer: "old", score: 2 },
		});
		expect(text).toContain("Earlier: Level 1 · Count");
		expect(text).toContain("scored 2");
	});

	it("falls back to a passing placeholder without an API key", async () => {
		const f = await createGrader({})(input);
		expect(f.score).toBe(3);
		expect(f.summary).toMatch(/ANTHROPIC_API_KEY/);
	});
});
