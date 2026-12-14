import { Marked } from "marked";
import { highlight, type TokenWriter, untab } from "./highlight";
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

// The web view's dark-mode colors, for MARKDOWN_DARK_CSS.
const TOKEN_DARK = new Map([
	["tok-comment", "#71717a"],
	["tok-keyword", "#fb7185"],
	["tok-string", "#7dd3fc"],
	["tok-string2", "#6ee7b7"],
	["tok-number", "#93c5fd"],
	["tok-bool", "#93c5fd"],
	["tok-atom", "#93c5fd"],
	["tok-typeName", "#fcd34d"],
	["tok-className", "#fcd34d"],
	["tok-namespace", "#fcd34d"],
	["tok-definition", "#c4b5fd"],
	["tok-propertyName", "#c4b5fd"],
	["tok-variableName", "#6ee7b7"],
	["tok-operator", "#a1a1aa"],
	["tok-punctuation", "#a1a1aa"],
]);

// One class per token, the same one its inline style comes from, so light
// and dark agree on a token with more than one class.
const inlineStyles: TokenWriter = (text, classes) => {
	const tok = classes.split(" ").find((c) => TOKEN_STYLES.has(c));
	return tok
		? `<span class="${tok}" style="${TOKEN_STYLES.get(tok)}">${escapeHtml(text)}</span>`
		: escapeHtml(text);
};

const marked = new Marked({
	gfm: true,
	renderer: {
		code({ text, lang }) {
			const name = lang?.match(/^\S*/)?.[0] ?? "";
			const html =
				highlight(text, name, inlineStyles) ?? escapeHtml(untab(text));
			return `<pre class="md-pre" style="background:#f4f4f5;border:1px solid #e4e4e7;border-radius:6px;padding:12px 14px;overflow-x:auto;font-family:${MONO};font-size:13px;line-height:1.5;color:#18181b;margin:12px 0"><code>${html}</code></pre>`;
		},
		// marked gives the raw text: `<select>` would be a real select box.
		codespan({ text }) {
			return `<code class="md-code" style="background:#f4f4f5;border-radius:4px;padding:1px 4px;font-family:${MONO};font-size:0.875em">${escapeHtml(text)}</code>`;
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
	[/<th(?=[ >])/g, `<th class="md-th" style="${CELL};background:#f4f4f5"`],
	[/<td(?=[ >])/g, `<td class="md-td" style="${CELL}"`],
];

/**
 * Dark-mode colors for what renderMarkdown writes, for a <style> in the
 * email's head. Clients that read prefers-color-scheme (Apple Mail, Outlook
 * for Mac and iOS) use it; the rest keep the inline light colors.
 */
export const MARKDOWN_DARK_CSS = [
	".md-pre{background:#18181b!important;border-color:#27272a!important;color:#f4f4f5!important}",
	".md-code{background:#27272a!important}",
	".md-th,.md-td{border-color:#3f3f46!important}",
	".md-th{background:#18181b!important}",
	...[...TOKEN_DARK].map(([tok, color]) => `.${tok}{color:${color}!important}`),
].join("\n");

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
