import { describe, expect, it } from "vitest";
import { SAMPLE_BANK } from "#/test/fixtures";
import { answerEmail, feedbackEmail, hintEmail, questionEmail } from "./emails";
import { parseQuestions } from "./questions-md";

const [q] = parseQuestions(SAMPLE_BANK);
const base = { q, token: "abc234", appUrl: "https://example.com/coding" };
const feedback = {
	score: 4,
	summary: "Solid.",
	works: ["Uses a `Map`."],
	issues: ["Misses empty input."],
	complexity: "O(1) per call.",
	goingFurther: "What if words arrive from a stream?",
};

describe("emails", () => {
	it("sends only level 1, with the token in the subject", () => {
		const e = questionEmail(q, "abc234", base.appUrl);
		expect(e.subject).toBe("Q02 · Counter [#abc234]");
		expect(e.text).toContain("Level 1 of 2 · Count");
		expect(e.text).not.toContain("Return the top word.");
		expect(e.text).not.toContain("const m = new Map");
		expect(e.html).toContain("<pre");
		expect(e.text).toContain("https://example.com/coding/q/Q02");
	});

	it("on a pass, shows the model answer and the next level", () => {
		const e = feedbackEmail({
			...base,
			level: 1,
			feedback,
			outcome: { kind: "advance", next: 2 },
		});
		expect(e.subject).toBe("Re: Q02 · Counter [#abc234]");
		expect(e.text).toContain("4/5");
		expect(e.text).toContain("const m = new Map");
		expect(e.text).toContain("Return the top word.");
	});

	it("below the pass mark, asks for another go and hides the answer", () => {
		const e = feedbackEmail({
			...base,
			level: 1,
			feedback: { ...feedback, score: 2 },
			outcome: { kind: "retry" },
		});
		expect(e.text).toContain("Level 2 unlocks at 3/5");
		expect(e.text).not.toContain("const m = new Map");
		expect(e.text).not.toContain("Return the top word.");
	});

	it("says when the question is done", () => {
		const e = feedbackEmail({
			...base,
			level: 2,
			feedback,
			outcome: { kind: "finished", score: 3.5 },
		});
		expect(e.text).toContain("Counter: 3.5/5 across 2 levels");
	});

	it("reveals hints one at a time, then points at the answer", () => {
		expect(hintEmail({ ...base, level: 1, shown: 1 }).text).toContain(
			"Hint 1 of 2",
		);
		expect(hintEmail({ ...base, level: 1, shown: 1 }).text).not.toContain(
			"Default to 0",
		);
		expect(hintEmail({ ...base, level: 1, shown: 3 }).text).toContain(
			"every hint",
		);
		expect(answerEmail({ ...base, level: 1 }).text).toContain(
			"const m = new Map",
		);
	});
});
