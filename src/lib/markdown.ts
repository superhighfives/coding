import { Marked } from "marked";

/**
 * Markdown to HTML for emails. Email clients ignore most stylesheets, so the
 * styles go inline on each element.
 */

const MONO =
	"ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

const marked = new Marked({
	gfm: true,
	renderer: {
		code({ text }) {
			return `<pre style="background:#f4f4f5;border:1px solid #e4e4e7;border-radius:6px;padding:12px 14px;overflow-x:auto;font-family:${MONO};font-size:13px;line-height:1.5;color:#18181b;margin:12px 0"><code>${escapeHtml(text)}</code></pre>`;
		},
		codespan({ text }) {
			return `<code style="background:#f4f4f5;border-radius:4px;padding:1px 4px;font-family:${MONO};font-size:13px">${text}</code>`;
		},
	},
});

export function renderMarkdown(md: string): string {
	return marked.parse(md, { async: false });
}

export function escapeHtml(s: string): string {
	return s
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}
