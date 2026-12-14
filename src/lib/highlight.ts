import { parser as cssParser } from "@lezer/css";
import { classHighlighter, highlightCode } from "@lezer/highlight";
import { parser } from "@lezer/javascript";
import { Marked } from "marked";
import { escapeHtml } from "./html";

/**
 * Markdown to HTML for the web view, with fenced code highlighted by Lezer
 * (the parser CodeMirror uses). Tokens get `tok-*` classes, styled in
 * styles.css. Lezer is large, so import this only where the editor already
 * loads it (the question page) or on the server.
 */

const PARSERS = new Map([
	["ts", parser.configure({ dialect: "ts" })],
	["typescript", parser.configure({ dialect: "ts" })],
	["tsx", parser.configure({ dialect: "ts jsx" })],
	["js", parser],
	["javascript", parser],
	["jsx", parser.configure({ dialect: "jsx" })],
	["css", cssParser],
]);

/** Code shows with 2-space indents everywhere, whatever wrote it (Biome, Claude). */
export const untab = (code: string) => code.replace(/\t/g, "  ");

/** Writes one token as HTML. `classes` is Lezer's tok-* classes, or "" for plain text. */
export type TokenWriter = (text: string, classes: string) => string;

const asClasses: TokenWriter = (text, classes) =>
	classes
		? `<span class="${classes}">${escapeHtml(text)}</span>`
		: escapeHtml(text);

/** Highlighted, escaped HTML for the code, or null for a language we don't parse. */
export function highlight(
	code: string,
	lang: string,
	write: TokenWriter = asClasses,
): string | null {
	const langParser = PARSERS.get(lang);
	if (!langParser) return null;
	const spaced = untab(code);
	let html = "";
	highlightCode(
		spaced,
		langParser.parse(spaced),
		classHighlighter,
		(text, classes) => {
			html += write(text, classes);
		},
		() => {
			html += "\n";
		},
	);
	return html;
}

const marked = new Marked({
	gfm: true,
	renderer: {
		code({ text, lang }) {
			const name = lang?.match(/^\S*/)?.[0] ?? "";
			const html = highlight(text, name) ?? escapeHtml(untab(text));
			const cls = name ? ` class="language-${name}"` : "";
			return `<pre><code${cls}>${html}</code></pre>`;
		},
		// GitHub's alert syntax: a quote that starts with [!WARNING] is a banner.
		blockquote({ tokens }) {
			const body = this.parser.parse(tokens);
			const warning = body.replace(/^<p>\[!WARNING\]\s*/, "<p>");
			return warning === body
				? `<blockquote>\n${body}</blockquote>\n`
				: `<aside class="callout-warning">\n${warning}</aside>\n`;
		},
	},
});

export function markdownToHtml(md: string): string {
	return marked.parse(md, { async: false });
}
