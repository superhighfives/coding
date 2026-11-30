import type { Feedback, Level } from "#/db/schema";
import { escapeHtml, renderMarkdown } from "./markdown";

/**
 * Every email the app sends. Each builder returns a subject plus matching
 * text and HTML bodies, written as markdown and rendered for both.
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
	intro: string;
	levels: Level[];
}

export function subjectFor(q: QuestionInfo, token: string): string {
	return `${q.id} · ${q.title} [#${token}]`;
}

const COMMANDS = [
	"Reply with your code (or pseudocode, or a plan). Feedback comes back in this thread.",
	"Or reply with one word: `hint`, `answer` (the model answer), `skip` (move on to the next level) or `next` (a new question).",
].join("\n\n");

function levelBlock(q: QuestionInfo, n: number): string {
	const l = q.levels[n - 1];
	const of = q.levels.length > 1 ? ` of ${q.levels.length}` : "";
	return `### Level ${n}${of} · ${l.name}\n\n${l.prompt}`;
}

export function questionEmail(
	q: QuestionInfo,
	token: string,
	appUrl: string,
): Email {
	const meta = `${q.topic} · ${q.difficulty}${q.levels.length > 1 ? ` · ${q.levels.length} levels` : ""}`;
	const md = [
		`## ${q.title}`,
		`_${meta}_`,
		q.intro,
		levelBlock(q, 1),
		"***",
		COMMANDS,
	]
		.filter(Boolean)
		.join("\n\n");
	return build(subjectFor(q, token), md, appUrl, q.id);
}

export function feedbackEmail(opts: {
	q: QuestionInfo;
	token: string;
	appUrl: string;
	level: number;
	feedback: Feedback;
	outcome:
		| { kind: "retry" }
		| { kind: "advance"; next: number }
		| { kind: "finished"; score: number };
}): Email {
	const { q, level, feedback: f, outcome } = opts;
	const lvl = q.levels[level - 1];
	const parts = [
		`## ${scoreBar(f.score)} ${f.score}/5 · Level ${level} · ${lvl.name}`,
		f.summary,
	];
	if (f.works.length) parts.push(`**What works**\n\n${list(f.works)}`);
	if (f.issues.length)
		parts.push(`**Bugs, edge cases, design**\n\n${list(f.issues)}`);
	parts.push(`**Complexity**\n\n${f.complexity}`);
	parts.push(`**Going further**\n\n${f.goingFurther}`);

	if (outcome.kind === "retry") {
		parts.push(
			"***",
			`${level < q.levels.length ? `Level ${level + 1} unlocks` : "The question is done"} at 3/5 or above. Reply with a revised answer, or \`hint\`, \`answer\` or \`skip\`.`,
		);
	} else {
		parts.push("***", `### Model answer · Level ${level}`, lvl.answer);
		if (outcome.kind === "advance") {
			parts.push("***", levelBlock(q, outcome.next), "***", COMMANDS);
		} else {
			parts.push(
				"***",
				`**Done.** ${q.title}: ${outcome.score}/5 across ${q.levels.length} level${q.levels.length > 1 ? "s" : ""}. Reply \`next\` for another question now, or wait for tomorrow's.`,
			);
		}
	}
	return build(
		`Re: ${subjectFor(q, opts.token)}`,
		parts.join("\n\n"),
		opts.appUrl,
		q.id,
	);
}

export function hintEmail(opts: {
	q: QuestionInfo;
	token: string;
	appUrl: string;
	level: number;
	shown: number; // hints shown so far, including this one
}): Email {
	const { q, level, shown } = opts;
	const hints = q.levels[level - 1].hints;
	const md =
		shown > hints.length
			? `That's every hint for level ${level}. Reply \`answer\` to see the model answer.`
			: [
					`**Hint ${shown} of ${hints.length} · Level ${level}**`,
					hints
						.slice(0, shown)
						.map((h, i) => `${i + 1}. ${h}`)
						.join("\n"),
				].join("\n\n");
	return build(`Re: ${subjectFor(q, opts.token)}`, md, opts.appUrl, q.id);
}

export function answerEmail(opts: {
	q: QuestionInfo;
	token: string;
	appUrl: string;
	level: number;
}): Email {
	const { q, level } = opts;
	const md = [
		`### Model answer · Level ${level} · ${q.levels[level - 1].name}`,
		q.levels[level - 1].answer,
		"***",
		"You can still reply with your own version for feedback (scored out of 3 now that you've seen this), or `skip` to move on.",
	].join("\n\n");
	return build(`Re: ${subjectFor(q, opts.token)}`, md, opts.appUrl, q.id);
}

export function noticeEmail(
	subject: string,
	md: string,
	appUrl: string,
): Email {
	return build(subject, md, appUrl);
}

function list(items: string[]): string {
	return items.map((i) => `- ${i}`).join("\n");
}

function scoreBar(score: number): string {
	return "■".repeat(score) + "□".repeat(5 - score);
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
