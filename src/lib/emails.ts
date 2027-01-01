import { type Essay, type EssayLinks, essaySubject } from "./essays";
import { escapeHtml } from "./html";
import type { Lesson } from "./lesson";
import { MARKDOWN_DARK_CSS, renderInline, renderMarkdown } from "./markdown";
import type { Level } from "./questions-md";

/**
 * Every email the app sends. Each builder returns a subject plus matching
 * text and HTML bodies, written as markdown and rendered for both. Emails are
 * for reading and thinking; the code is written and graded on the site.
 */

export interface Email {
	subject: string;
	text: string;
	html: string;
}

export interface QuestionInfo {
	id: string;
	title: string;
	topic: string;
	difficulty: string;
	kind: string;
	intro: string;
	levels: Level[];
}

export function subjectFor(q: QuestionInfo, token: string): string {
	return `${q.id} · ${q.title} · Coding [#${token}]`;
}

/** The first paragraph of prose: the intro's, or level 1's for one-level questions. */
function lead(q: QuestionInfo): string {
	for (const text of [q.intro, q.levels[0]?.prompt ?? ""]) {
		const para = text
			.split(/\n\s*\n/)
			.map((p) => p.trim())
			.find((p) => p && !/^(```|\*\*|#|[-*] |\d+\. )/.test(p));
		if (para) return para;
	}
	return "";
}

/** Where the code happens, by kind. */
function onTheSite(q: QuestionInfo, appUrl: string): string {
	const what =
		q.kind === "UI"
			? "the codebase, the mockup and a live preview"
			: "the editor, the examples, hints and a walkthrough";
	return `**Build it on the site:** [${q.id} · ${q.title}](${appUrl}/q/${q.id}) has ${what}.`;
}

/**
 * The daily question email, when the home page asks for questions: the short
 * version, a lesson on the ideas behind the problem, then a few questions to
 * answer by reply.
 * The code happens on the site. Without a lesson (Claude failed), the problem
 * in a paragraph and a request for an approach.
 */
export function questionEmail(
	q: QuestionInfo,
	token: string,
	appUrl: string,
	lesson: Lesson | null,
): Email {
	const meta = `${q.topic} · ${q.difficulty}${q.levels.length > 1 ? ` · ${q.levels.length} levels` : ""}`;
	const md = [
		`# ${q.title}`,
		`_${meta}_`,
		...(lesson
			? [
					"## The short version",
					lesson.tldr,
					"***",
					"## The full lesson",
					lesson.body,
					"***",
					"## Questions for you",
					lesson.questions.map((c, i) => `${i + 1}. ${c.question}`).join("\n"),
					"Reply with your thinking: a few sentences each, no code. Ask about anything that didn't make sense, too. You'll get a discussion back, not a score.",
				]
			: [
					lead(q),
					"Reply with how you'd approach it, in a few sentences. You'll get a discussion back, not a score.",
				]),
		"***",
		onTheSite(q, appUrl),
		"Reply `next` for another question.",
	]
		.filter(Boolean)
		.join("\n\n");
	return build(subjectFor(q, token), md, appUrl, `/q/${q.id}`);
}

const SERIF = "Georgia, 'Times New Roman', serif";
const UI =
	"-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const MUTED = "#71717a";
const ACCENT = "#b45309";

/**
 * Dark mode, in the site's dark colors. The inline styles are the light
 * colors; these win with !important where the client reads
 * prefers-color-scheme. Gmail doesn't, and keeps the light colors.
 */
const DARK_STYLE = `<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (prefers-color-scheme: dark){
.e-bg{background:#09090b!important}
.e-text{color:#d4d4d8!important}
.e-head{color:#fafafa!important}
.e-muted{color:#a1a1aa!important}
.e-accent{color:#fbbf24!important}
.e-rule,hr{border-color:#27272a!important}
${MARKDOWN_DARK_CSS}
}
</style>`;

/** Essays link to the site by path ("/read/arrays"); email needs the full address. */
const absolute = (md: string, appUrl: string) =>
	md.replace(/\]\(\//g, `](${appUrl}/`);

/**
 * The daily email: the short version and an essay to read, then "Go deeper" (reading) and "Push
 * yourself" (questions on the site). Reply to talk it through. `review` marks
 * an essay coming round again; `next` is tomorrow's.
 */
export function essayEmail(
	essay: Essay,
	opts: {
		appUrl: string;
		links: EssayLinks;
		review?: boolean;
		next?: Essay;
	},
): Email {
	const { appUrl, links } = opts;
	const url = `${appUrl}/essays/${essay.slug}`;
	const kicker = `${opts.review ? "Again · " : ""}Essay · ${essay.minutes} minute read`;
	const tail = [
		links.reading.length
			? `## Go deeper\n\n${links.reading.map((r) => `- [${r.title}](${appUrl}/read/${r.slug}): ${r.summary}`).join("\n")}`
			: "",
		links.practice.length
			? `## Push yourself\n\n${links.practice.map((q) => `- [${q.id} · ${q.title}](${appUrl}/q/${q.id}) · ${q.difficulty}`).join("\n")}`
			: "",
		"***",
		"Reply to talk it through: ask about anything that didn't land, push back, or say where it took you. Reply `next` for the next essay now.",
		opts.next ? `Tomorrow: **${opts.next.title}**` : "",
	]
		.filter(Boolean)
		.join("\n\n");
	const short = `## The short version\n\n${absolute(essay.tldr, appUrl)}\n\n***`;
	const body = absolute(essay.body, appUrl);

	const text = [
		kicker,
		`# ${essay.title}`,
		essay.dek,
		`Read it on the web: ${url}`,
		short,
		body,
		tail,
	].join("\n\n");

	const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(essay.title)}</title>
${DARK_STYLE}</head>
<body class="e-bg" style="margin:0;padding:0;background:#ffffff">
<div class="e-text" style="max-width:600px;margin:0 auto;padding:28px 20px;font-family:${SERIF};font-size:17px;line-height:1.65;color:#27272a">
<p class="e-accent" style="margin:0 0 10px;font:600 12px/1.4 ${UI};letter-spacing:0.08em;text-transform:uppercase;color:${ACCENT}">${escapeHtml(kicker)} <a class="e-muted" href="${escapeHtml(url)}" style="float:right;color:${MUTED};font-weight:400;letter-spacing:0;text-transform:none">Read on the web</a></p>
<h1 class="e-head" style="margin:0 0 12px;font:600 30px/1.2 ${SERIF};color:#18181b">${escapeHtml(essay.title)}</h1>
<p class="e-muted e-rule" style="margin:0 0 24px;padding-bottom:20px;border-bottom:1px solid #e4e4e7;font-size:20px;line-height:1.5;color:${MUTED}">${renderInline(essay.dek)}</p>
${styleProse(renderMarkdown(`${short}\n\n${body}`))}
<div class="e-rule" style="margin-top:32px;padding-top:8px;border-top:1px solid #e4e4e7">
${styleProse(renderMarkdown(tail))}
</div>
</div></body></html>`;
	return { subject: essaySubject(essay), text, html };
}

/** Claude's reply about an essay, in its thread. */
export function essayDiscussionEmail(opts: {
	essay: Essay;
	subject: string;
	appUrl: string;
	reply: string;
}): Email {
	const md = [
		opts.reply,
		"***",
		`Reply to keep talking it through. [${opts.essay.title}](${opts.appUrl}/essays/${opts.essay.slug}) is on the site, with its links.`,
	].join("\n\n");
	return build(
		replySubject(opts.subject),
		md,
		opts.appUrl,
		`/essays/${opts.essay.slug}`,
	);
}

// Headings, links and rules in the essay's own colors, inline for email.
function styleProse(html: string): string {
	return html
		.replace(
			/<h2>/g,
			`<h2 class="e-head" style="margin:28px 0 10px;font:600 21px/1.3 ${SERIF};color:#18181b">`,
		)
		.replace(/<a href=/g, `<a class="e-accent" style="color:${ACCENT}" href=`)
		.replace(
			/<hr>/g,
			'<hr class="e-rule" style="border:0;border-top:1px solid #e4e4e7;margin:24px 0">',
		);
}

/**
 * The subject of a reply to `subject`, with one "Re:". Gmail threads only
 * while the subject stays the same, so replies keep the incoming one, even
 * when its run is gone and the reply lands in a new run.
 */
export function replySubject(subject: string): string {
	return `Re: ${subject.replace(/^(\s*re:\s*)+/i, "")}`;
}

/** Claude's reply to your thinking, in the thread. */
export function discussionEmail(opts: {
	q: QuestionInfo;
	subject: string;
	appUrl: string;
	reply: string;
}): Email {
	const md = [
		opts.reply,
		"***",
		"Reply to keep talking it through.",
		onTheSite(opts.q, opts.appUrl),
	].join("\n\n");
	return build(replySubject(opts.subject), md, opts.appUrl, `/q/${opts.q.id}`);
}

export function noticeEmail(
	subject: string,
	md: string,
	appUrl: string,
): Email {
	return build(subject, md, appUrl);
}

function build(subject: string, md: string, appUrl: string, path = ""): Email {
	const link = `${appUrl}${path}`;
	const text = `${md}\n\n***\n${link}`;
	const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
${DARK_STYLE}</head>
<body class="e-bg" style="margin:0;padding:0;background:#ffffff">
<div class="e-text" style="max-width:640px;margin:0 auto;padding:24px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#18181b">
${renderMarkdown(md).replace(/<a href=/g, `<a class="e-accent" style="color:${ACCENT}" href=`)}
<p class="e-muted" style="margin-top:32px;font-size:12px;color:#71717a;font-family:ui-monospace,Menlo,monospace"><a class="e-muted" href="${escapeHtml(link)}" style="color:#71717a">${escapeHtml(link.replace(/^https?:\/\//, ""))}</a></p>
</div></body></html>`;
	return { subject, text, html };
}
