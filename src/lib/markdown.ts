import { Marked } from "marked";
import { highlight, type TokenWriter } from "./highlight";
import { escapeHtml } from "./html";

/**
 * Markdown to HTML for emails. Email clients ignore most stylesheets, so the
 * styles go inline on each element.
 */

const MONO =
	"ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

// The web view's light-mode colors (styles.css), inline because email
// clients drop classes and <style>. Keyed by Lezer's tok-* classes.
const TOKEN_STYLES = new Map([
	["tok-comment", "color:#71717a;font-style:italic"],
	["tok-keyword", "color:#e11d48"],
	["tok-string", "color:#075985"],
	["tok-string2", "color:#047857"],
	["tok-number", "color:#1d4ed8"],
	["tok-bool", "color:#1d4ed8"],
	["tok-atom", "color:#1d4ed8"],
	["tok-typeName", "color:#b45309"],
	["tok-className", "color:#b45309"],
	["tok-namespace", "color:#b45309"],
	["tok-definition", "color:#6d28d9"],
	["tok-propertyName", "color:#6d28d9"],
	["tok-variableName", "color:#047857"],
	["tok-operator", "color:#71717a"],
	["tok-punctuation", "color:#71717a"],
]);

const inlineStyles: TokenWriter = (text, classes) => {
	const style = classes
		.split(" ")
		.map((c) => TOKEN_STYLES.get(c))
		.find((s) => s !== undefined);
	return style
		? `<span style="${style}">${escapeHtml(text)}</span>`
		: escapeHtml(text);
};

const marked = new Marked({
	gfm: true,
	renderer: {
		code({ text, lang }) {
			const name = lang?.match(/^\S*/)?.[0] ?? "";
			const html = highlight(text, name, inlineStyles) ?? escapeHtml(text);
			return `<pre style="background:#f4f4f5;border:1px solid #e4e4e7;border-radius:6px;padding:12px 14px;overflow-x:auto;font-family:${MONO};font-size:13px;line-height:1.5;color:#18181b;margin:12px 0"><code>${html}</code></pre>`;
		},
		codespan({ text }) {
			return `<code style="background:#f4f4f5;border-radius:4px;padding:1px 4px;font-family:${MONO};font-size:0.875em">${text}</code>`;
		},
	},
});

// Tables (a lesson's traces by hand) get borders inline, for the same reason.
const CELL =
	"border:1px solid #e4e4e7;padding:4px 8px;text-align:left;vertical-align:top";
const TABLE_STYLES: [RegExp, string][] = [
	[
		/<table>/g,
		'<table style="border-collapse:collapse;margin:12px 0;font-size:14px">',
	],
	[/<th(?=[ >])/g, `<th style="${CELL};background:#f4f4f5"`],
	[/<td(?=[ >])/g, `<td style="${CELL}"`],
];

export function renderMarkdown(md: string): string {
	return TABLE_STYLES.reduce(
		(html, [tag, styled]) => html.replace(tag, styled),
		marked.parse(md, { async: false }),
	);
}

/** One line of markdown (bold, code, links) without a wrapping <p>. */
export function renderInline(md: string): string {
	return marked.parseInline(md, { async: false });
}
