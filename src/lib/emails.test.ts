import { describe, expect, it } from "vitest";
import { SAMPLE_BANK } from "#/test/fixtures";
import { discussionEmail, questionEmail, replySubject } from "./emails";
import { parseQuestions } from "./questions-md";

const [q] = parseQuestions(SAMPLE_BANK);
const appUrl = "https://example.com/coding";
const lesson = {
	tldr: "We count words. What you need to know:\n\n- A `Map` maps each key to a value.",
	body: "## The problem\n\nA `Map` keeps a count for each word.",
	questions: [
		{ question: "Why a `Map` over an object?", notes: "SECRET NOTES one" },
		{
			question: "What should an unseen word return?",
			notes: "SECRET NOTES two",
		},
	],
};

describe("emails", () => {
	it("teaches the ideas, asks questions, and sends you to the site for the code", () => {
		const e = questionEmail(q, "abc234", appUrl, lesson);
		expect(e.subject).toBe("CTR · Counter · Coding [#abc234]");
		expect(e.text).toContain("A `Map` keeps a count for each word.");
		// The short version comes first, before the full lesson.
		expect(e.text.indexOf("## The short version")).toBeLessThan(
			e.text.indexOf("## The full lesson"),
		);
		expect(e.text).toContain("- A `Map` maps each key to a value.");
		expect(e.text).toContain("## Questions for you");
		expect(e.text).toContain("1. Why a `Map` over an object?");
		expect(e.text).toContain("2. What should an unseen word return?");
		expect(e.text).toContain(`[CTR · Counter](${appUrl}/q/CTR)`);
		// No task: no level prompt, model answer or reviewer notes.
		expect(e.text).not.toContain("Implement `count(word)`");
		expect(e.text).not.toContain("const m = new Map");
		expect(e.text).not.toContain("SECRET NOTES");
	});

	it("still goes out without a lesson, with the problem and a request for an approach", () => {
		const e = questionEmail(q, "abc234", appUrl, null);
		expect(e.text).toContain("Build a counter.");
		expect(e.text).toContain("how you'd approach it");
		expect(e.text).not.toContain("Questions for you");
	});

	it("uses level 1's first paragraph when there's no intro", () => {
		const e = questionEmail({ ...q, intro: "" }, "abc234", appUrl, null);
		expect(e.text).toContain("Implement `count(word)`.");
	});

	it("replies in the thread with the discussion and the link", () => {
		const e = discussionEmail({
			q,
			subject: "Re: CTR · Counter [#abc234]",
			appUrl,
			reply: "A `Map` keeps insertion order.",
		});
		expect(e.subject).toBe("Re: CTR · Counter [#abc234]");
		expect(e.text).toContain("A `Map` keeps insertion order.");
		expect(e.text).toContain(`${appUrl}/q/CTR`);
		expect(e.html).toMatch(/<code[^>]*>Map<\/code>/);
	});

	it("shows inline code as text, not as the HTML it names", () => {
		const e = discussionEmail({
			q,
			subject: "x",
			appUrl,
			reply: "Use a `<select>` with `<option>` items.",
		});
		expect(e.html).toContain("&lt;select&gt;</code>");
		expect(e.html).not.toContain("<select>");
	});

	it("replies with one Re:", () => {
		expect(replySubject("CTR · Counter [#abc234]")).toBe(
			"Re: CTR · Counter [#abc234]",
		);
		expect(replySubject("Re: RE: re:CTR · Counter")).toBe("Re: CTR · Counter");
	});
});
