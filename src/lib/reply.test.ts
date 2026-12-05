import { describe, expect, it } from "vitest";
import {
	parseReply,
	questionIdFromSubject,
	referencedIds,
	stripQuoted,
	tokenFromSubject,
} from "./reply";

describe("parseReply", () => {
	it("recognises one-word commands", () => {
		expect(parseReply("hint")).toEqual({ kind: "hint" });
		expect(
			parseReply(
				"  Answer.\n\nOn Mon, 1 Dec 2026 at 07:00, coding <c@x.com> wrote:\n> old",
			),
		).toEqual({ kind: "answer" });
		expect(parseReply("NEXT")).toEqual({ kind: "next" });
		expect(parseReply("next level")).toEqual({ kind: "next-level" });
		expect(parseReply("skip!")).toEqual({ kind: "next-level" });
	});

	it("recognises training-wheel commands", () => {
		expect(parseReply("step")).toEqual({ kind: "step" });
		expect(parseReply("Next step.")).toEqual({ kind: "step" });
		expect(parseReply("primer")).toEqual({ kind: "primer" });
		expect(parseReply("starter code")).toEqual({ kind: "starter" });
	});

	it("sends stuck, help and ? to the tutor", () => {
		expect(parseReply("stuck")).toEqual({
			kind: "tutor",
			text: "I'm stuck and don't know where to start.",
		});
		expect(parseReply("Stuck: how do I store the fields?\n\n> quoted")).toEqual(
			{ kind: "tutor", text: "how do I store the fields?" },
		);
		expect(parseReply("? why a Map and not an object")).toEqual({
			kind: "tutor",
			text: "why a Map and not an object",
		});
		expect(parseReply("helper(x);")).toMatchObject({ kind: "submit" });
		expect(parseReply("stuckCount++;")).toMatchObject({ kind: "submit" });
	});

	it("treats anything else as an answer", () => {
		const r = parseReply("function f() {\n  return 1;\n}\n");
		expect(r).toEqual({
			kind: "submit",
			text: "function f() {\n  return 1;\n}",
		});
	});

	it("is empty when only quoted text remains", () => {
		expect(parseReply("\n> quoted\n")).toEqual({ kind: "empty" });
	});
});

describe("stripQuoted", () => {
	it("cuts Gmail's wrapped attribution line", () => {
		const body =
			"const x = 1;\n\nOn Mon, 1 Dec 2026 at 07:00, coding <coding@mail.example.com>\nwrote:\n\n> Q01";
		expect(stripQuoted(body)).toBe("const x = 1;");
	});

	it("cuts Outlook headers and signatures, keeps indentation", () => {
		expect(
			stripQuoted(
				"  if (a) {\n    b();\n  }\nFrom: coding\nSent: today\n\nold",
			),
		).toBe("  if (a) {\n    b();\n  }");
		expect(stripQuoted("x\n-- \nme")).toBe("x");
	});
});

describe("threading", () => {
	it("finds the token in a subject", () => {
		expect(tokenFromSubject("Re: Q07 · Key-value store [#K3x9q2]")).toBe(
			"k3x9q2",
		);
		expect(tokenFromSubject("Re: hello")).toBeNull();
	});

	it("finds the question ID in a subject", () => {
		expect(questionIdFromSubject("Re: UND · Undo stack [#z4ga48]")).toBe("UND");
		expect(questionIdFromSubject("Re: hello")).toBeNull();
	});

	it("orders referenced ids In-Reply-To first, then newest reference", () => {
		expect(
			referencedIds({ inReplyTo: "<C@x>", references: "<A@x> <B@x> <C@x>" }),
		).toEqual(["c@x", "b@x", "a@x"]);
		expect(referencedIds({})).toEqual([]);
	});
});
