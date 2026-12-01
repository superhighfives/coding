import { describe, expect, it } from "vitest";
import { SKILLS } from "./questions-md";
import { parseAll, parseReading, primaryReading, READINGS } from "./reading";

const PIECE = `# Map and Set
**Skills:** maps, strings
**In short:** Look things up fast.

Body text.

## The idea
More.`;

describe("parseReading", () => {
	it("reads the track and slug from the path, and the header fields", () => {
		expect(parseReading("foundations/05-map-and-set.md", PIECE)).toEqual({
			slug: "map-and-set",
			track: "foundations",
			title: "Map and Set",
			summary: "Look things up fast.",
			skills: ["strings", "maps"],
			body: "Body text.\n\n## The idea\nMore.",
		});
	});

	it("allows pieces with no skills", () => {
		const md = "# Big O\n**In short:** Growth.\n\nBody.";
		expect(parseReading("computer-science/01-big-o.md", md).skills).toEqual([]);
	});

	it("rejects bad names, tracks, skills and missing summaries", () => {
		expect(() => parseReading("foundations/map.md", PIECE)).toThrow(/name it/);
		expect(() => parseReading("cooking/01-eggs.md", PIECE)).toThrow(
			/unknown track/,
		);
		expect(() =>
			parseReading(
				"foundations/01-x.md",
				PIECE.replace("maps, strings", "maps, magic"),
			),
		).toThrow(/skills must come from/);
		expect(() => parseReading("foundations/01-x.md", "# X\n\nBody.")).toThrow(
			/In short/,
		);
	});

	it("orders by track, then file number, and rejects duplicate slugs", () => {
		const md = "# T\n**In short:** S.";
		const all = parseAll({
			"react/01-a.md": md,
			"foundations/02-c.md": md,
			"foundations/01-b.md": md,
		});
		expect(all.map((r) => r.slug)).toEqual(["b", "c", "a"]);
		expect(() =>
			parseAll({ "react/01-a.md": md, "interview/01-a.md": md }),
		).toThrow(/duplicate/);
	});
});

describe("the reading in reading/", () => {
	it("parses, with every track filled", () => {
		const tracks = new Set(READINGS.map((r) => r.track));
		expect(tracks).toEqual(
			new Set(["foundations", "computer-science", "interview", "react"]),
		);
	});

	it("covers every skill, so every question links to some reading", () => {
		const missing = SKILLS.filter((s) => primaryReading(s) === undefined);
		expect(missing).toEqual([]);
	});

	it("keeps the Markdown inside every <details> renderable", () => {
		for (const r of READINGS) {
			const prose = r.body.replace(/^```[\s\S]*?^```/gm, "");
			const opens = prose.match(/<details>/g)?.length ?? 0;
			const closes = prose.match(/<\/details>/g)?.length ?? 0;
			expect(closes, r.slug).toBe(opens);
			// Markdown inside an HTML block needs a blank line after </summary>.
			expect(prose, r.slug).not.toMatch(/<\/summary>\n(?!\n)/);
		}
	});
});
