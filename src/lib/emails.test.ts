import { describe, expect, it } from "vitest";
import { SAMPLE_BANK } from "#/test/fixtures";
import { discussionEmail, replySubject } from "./emails";
import { parseQuestions } from "./questions-md";

const [q] = parseQuestions(SAMPLE_BANK);
const appUrl = "https://example.com/coding";
describe("emails", () => {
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

	it("replies with one Re:", () => {
		expect(replySubject("CTR · Counter [#abc234]")).toBe(
			"Re: CTR · Counter [#abc234]",
		);
		expect(replySubject("Re: RE: re:CTR · Counter")).toBe("Re: CTR · Counter");
	});
});
