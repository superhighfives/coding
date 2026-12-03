import { describe, expect, it } from "vitest";
import { SAMPLE_BANK } from "#/test/fixtures";
import { discussionEmail, questionEmail } from "./emails";
import { parseQuestions } from "./questions-md";

const [q] = parseQuestions(SAMPLE_BANK);
const appUrl = "https://example.com/coding";
const concepts = [
	{ question: "Why a `Map` over an object?", notes: "SECRET NOTES one" },
	{ question: "What should an unseen word return?", notes: "SECRET NOTES two" },
];

describe("emails", () => {
	it("asks about the ideas and sends you to the site for the code", () => {
		const e = questionEmail(q, "abc234", appUrl, concepts);
		expect(e.subject).toBe("CTR · Counter [#abc234]");
		expect(e.text).toContain("Build a counter.");
		expect(e.text).toContain("1. Why a `Map` over an object?");
		expect(e.text).toContain("2. What should an unseen word return?");
		expect(e.text).toContain(`[CTR · Counter](${appUrl}/q/CTR)`);
		// No task: no level prompt, model answer or reviewer notes.
		expect(e.text).not.toContain("Implement `count(word)`");
		expect(e.text).not.toContain("const m = new Map");
		expect(e.text).not.toContain("SECRET NOTES");
	});

	it("still goes out, asking for an approach, without concept questions", () => {
		const e = questionEmail(q, "abc234", appUrl, []);
		expect(e.text).toContain("how you'd approach it");
		expect(e.text).not.toContain("Think it through");
	});

	it("uses level 1's first paragraph when there's no intro", () => {
		const e = questionEmail({ ...q, intro: "" }, "abc234", appUrl, concepts);
		expect(e.text).toContain("Implement `count(word)`.");
	});

	it("replies in the thread with the discussion and the link", () => {
		const e = discussionEmail({
			q,
			token: "abc234",
			appUrl,
			reply: "A `Map` keeps insertion order.",
		});
		expect(e.subject).toBe("Re: CTR · Counter [#abc234]");
		expect(e.text).toContain("A `Map` keeps insertion order.");
		expect(e.text).toContain(`${appUrl}/q/CTR`);
		expect(e.html).toMatch(/<code[^>]*>Map<\/code>/);
	});
});
