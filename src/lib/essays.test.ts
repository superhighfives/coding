import { describe, expect, it } from "vitest";
import { bankIndex } from "./bank";
import { essayEmail } from "./emails";
import {
	ESSAYS,
	type Essay,
	essayFromSubject,
	essayLinks,
	essaySubject,
	findEssay,
	pickEssay,
	withEssayPreviews,
} from "./essays";
import { READINGS } from "./reading";

const appUrl = "https://example.com/coding";
const words = (e: Essay) => e.body.split(/\s+/).filter(Boolean).length;
const readingExists = (slug: string) => READINGS.some((r) => r.slug === slug);
const questionExists = (id: string) => bankIndex().some((q) => q.id === id);

/** Why a site path doesn't open a page, if it doesn't. */
function badPath(path: string): string | null {
	const [, kind, rest] = path.match(/^\/(read|q|essays)\/([^/#?]+)$/) ?? [];
	if (kind === "read") return readingExists(rest) ? null : "no such reading";
	if (kind === "q") return questionExists(rest) ? null : "no such question";
	if (kind === "essays") return findEssay(rest) ? null : "no such essay";
	return "not /read/, /q/ or /essays/";
}

describe("essays", () => {
	it("are there to send", () => {
		expect(ESSAYS.length).toBeGreaterThan(0);
	});

	it("point to reading and questions that exist", () => {
		const bad = ESSAYS.flatMap((e) => [
			...e.reading
				.filter((s) => !readingExists(s))
				.map((s) => `${e.slug}: reading ${s}`),
			...e.practice
				.filter((id) => !questionExists(id))
				.map((id) => `${e.slug}: practice ${id}`),
		]);
		expect(bad).toEqual([]);
		for (const e of ESSAYS) {
			expect(e.reading.length, e.slug).toBeGreaterThan(0);
			expect(e.practice.length, e.slug).toBeGreaterThanOrEqual(2);
		}
	});

	it("link only to site pages that exist", () => {
		const bad = ESSAYS.flatMap((e) =>
			[...`${e.dek}\n${e.body}`.matchAll(/\]\(([^)\s]+)\)/g)].flatMap(
				([, path]) => {
					const why = badPath(path);
					return why ? [`${e.slug}: ${path} (${why})`] : [];
				},
			),
		);
		expect(bad).toEqual([]);
	});

	it("are long reads, but not too long", () => {
		const off = ESSAYS.filter((e) => words(e) < 1200 || words(e) > 2000).map(
			(e) => `${e.slug}: ${words(e)} words`,
		);
		expect(off).toEqual([]);
	});

	it("start with a short version: a few bullets and a code example", () => {
		const off = ESSAYS.filter((e) => {
			const n = e.tldr.split(/\s+/).filter(Boolean).length;
			return n < 80 || n > 260 || !e.tldr.includes("```ts");
		}).map((e) => e.slug);
		expect(off).toEqual([]);
	});

	it("fit in an email that Gmail shows whole", () => {
		// Gmail clips a message whose HTML is over about 102 KB.
		const big = ESSAYS.map((e) => ({
			slug: e.slug,
			kb:
				new TextEncoder().encode(
					essayEmail(e, { appUrl, links: essayLinks(e) }).html,
				).length / 1024,
		}))
			.filter((e) => e.kb > 90)
			.map((e) => `${e.slug}: ${Math.round(e.kb)} KB`);
		expect(big).toEqual([]);
	});

	it("are found again from a reply's subject", () => {
		for (const e of ESSAYS) {
			expect(essayFromSubject(`Re: ${essaySubject(e)}`)?.slug).toBe(e.slug);
			expect(essayFromSubject(`Re: Essay · ${e.title}`)?.slug).toBe(e.slug);
		}
	});
});

describe("picking the next essay", () => {
	const [a, b, c] = ["a", "b", "c"].map(
		(slug): Essay => ({
			slug,
			title: slug,
			dek: "",
			minutes: 1,
			reading: [],
			practice: [],
			kind: "Classic",
			tldr: "",
			body: "",
		}),
	);

	it("sends them in order, then the one sent longest ago again", () => {
		expect(pickEssay([a, b, c], new Map())?.essay.slug).toBe("a");
		// One added early in the order comes next.
		expect(
			pickEssay(
				[a, b, c],
				new Map([
					["a", 1],
					["c", 2],
				]),
			),
		).toEqual({
			essay: b,
			review: false,
		});
		expect(
			pickEssay(
				[a, b, c],
				new Map([
					["a", 3],
					["b", 1],
					["c", 2],
				]),
			),
		).toEqual({ essay: b, review: true });
	});
});

describe("the essay email", () => {
	const essay = ESSAYS[0];
	const e = essayEmail(essay, {
		appUrl,
		links: essayLinks(essay),
		next: ESSAYS[1],
	});

	it("is the essay, with links to go deeper and push yourself", () => {
		expect(e.subject).toBe(`${essay.title} · Coding`);
		expect(e.text).toContain(essay.dek);
		expect(e.text).toContain("## Go deeper");
		expect(e.text).toContain("## Push yourself");
		expect(e.text).toContain(`(${appUrl}/q/${essay.practice[0]})`);
		expect(e.text).toContain(`${appUrl}/essays/${essay.slug}`);
		expect(e.text).toContain("Reply to talk it through");
		expect(e.text).toContain(`Tomorrow: **${ESSAYS[1].title}**`);
	});

	it("makes every site link a full address", () => {
		expect(e.text).not.toMatch(/\]\(\//);
		expect(e.html).not.toMatch(/href="\//);
	});
});

describe("essay previews", () => {
	const link = (slug: string) => `<a href="/essays/${slug}">x</a>`;

	it("previews each other essay once, after the first block that links it", () => {
		const html = withEssayPreviews(
			[
				`<p>${link("the-map-habit")} and ${link("the-map-habit")} and ${link("how-to-start")}</p>`,
				`<ul><li>${link("counting-the-work")}</li></ul>`,
				`<p>${link("the-map-habit")} again</p>`,
			].join(""),
			"how-to-start",
		);
		const map = findEssay("the-map-habit");
		expect(html.match(/<details>/g)).toHaveLength(2);
		expect(html).toContain(`<summary>Essay · ${map?.title}</summary>`);
		expect(html).toMatch(
			/<li><a [^>]*>x<\/a><details>[\s\S]*<\/details><\/li>/,
		);
		expect(html).toMatch(/again<\/p>$/);
	});
});

describe("essay code", () => {
	it("indents with 2 spaces, never tabs", () => {
		const tabbed = ESSAYS.filter((e) => e.body.includes("\t")).map(
			(e) => e.slug,
		);
		expect(tabbed).toEqual([]);
	});
});
