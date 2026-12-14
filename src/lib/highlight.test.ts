import { describe, expect, it } from "vitest";
import { highlight, markdownToHtml } from "./highlight";
import { renderMarkdown } from "./markdown";

describe("highlight", () => {
	it("marks TypeScript tokens and escapes the code", () => {
		const html = highlight('const tag: string = "<b>"; // hi', "ts");
		expect(html).toContain('<span class="tok-keyword">const</span>');
		expect(html).toContain('<span class="tok-typeName">string</span>');
		expect(html).toContain("&lt;b&gt;");
		expect(html).toContain('<span class="tok-comment">// hi</span>');
	});

	it("parses JSX in tsx blocks", () => {
		expect(highlight("const a = <Panel title={x} />;", "tsx")).toContain(
			'<span class="tok-typeName">Panel</span>',
		);
	});

	it("marks CSS properties, custom properties and selectors", () => {
		const html = highlight(".card { padding: var(--space-4); }", "css");
		expect(html).toContain('<span class="tok-className">card</span>');
		expect(html).toContain('<span class="tok-propertyName">padding</span>');
		expect(html).toContain('<span class="tok-variableName">--space-4</span>');
	});

	it("leaves other languages to the plain renderer", () => {
		expect(highlight("x = 1", "python")).toBeNull();
		expect(highlight("x", "")).toBeNull();
		expect(highlight("x", "constructor")).toBeNull();
	});

	it("colors email code with inline styles, since clients drop classes", () => {
		const html = renderMarkdown('```ts\nconst a = "<b>"; // note\n```');
		expect(html).toContain(
			'<span class="tok-keyword" style="color:#e11d48">const</span>',
		);
		expect(html).toContain("&lt;b&gt;");
		expect(html).toContain("font-style:italic");
		// Classes are only for dark mode; every token keeps its inline light color.
		expect(html).not.toMatch(/class="tok-[^"]*">/);
	});

	it("turns a [!WARNING] quote into a banner, and leaves other quotes alone", () => {
		const html = markdownToHtml(
			"> [!WARNING]\n> **Spread props, not data.** Why.",
		);
		expect(html).toContain('<aside class="callout-warning">');
		expect(html).toContain(
			"<p><strong>Spread props, not data.</strong> Why.</p>",
		);
		expect(html).not.toContain("[!WARNING]");
		expect(markdownToHtml("> A quote.")).toContain("<blockquote>");
	});
	it("shows tabs as 2 spaces, on the site and in email", () => {
		const md = "```ts\nif (a) {\n\treturn 1;\n}\n```\n\n```txt\n\tplain\n```";
		for (const html of [markdownToHtml(md), renderMarkdown(md)]) {
			expect(html).not.toContain("\t");
			expect(html).toContain("  plain");
		}
	});
});
