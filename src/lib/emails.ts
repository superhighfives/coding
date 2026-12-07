import { escapeHtml } from "./html";
import type { Lesson } from "./lesson";
import { renderMarkdown } from "./markdown";
import type { Level } from "./questions-md";

/**
 * Every email the app sends. Each builder returns a subject plus matching
 * text and HTML bodies, written as markdown and rendered for both. Emails are
 * for thinking about ideas; the code is written and graded on the site.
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
	return `${q.id} · ${q.title} [#${token}]`;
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
 * The daily email: a lesson on the ideas behind the problem, then a few
 * questions to answer by reply. The code happens on the site. Without a
 * lesson (Claude failed), the problem in a paragraph and a request for an
 * approach.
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
	return build(subjectFor(q, token), md, appUrl, q.id);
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
	return build(replySubject(opts.subject), md, opts.appUrl, opts.q.id);
}

export function noticeEmail(
	subject: string,
	md: string,
	appUrl: string,
): Email {
	return build(subject, md, appUrl);
}

function build(
	subject: string,
	md: string,
	appUrl: string,
	questionId?: string,
): Email {
	const link = questionId ? `${appUrl}/q/${questionId}` : appUrl;
	const text = `${md}\n\n***\n${link}`;
	const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#ffffff">
<div style="max-width:640px;margin:0 auto;padding:24px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#18181b">
${renderMarkdown(md)}
<p style="margin-top:32px;font-size:12px;color:#71717a;font-family:ui-monospace,Menlo,monospace"><a href="${escapeHtml(link)}" style="color:#71717a">${escapeHtml(link.replace(/^https?:\/\//, ""))}</a></p>
</div></body></html>`;
	return { subject, text, html };
}
