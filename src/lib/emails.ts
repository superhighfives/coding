import type { Feedback, GuideStep, Level } from "#/db/schema";
import { escapeHtml } from "./html";
import { renderMarkdown } from "./markdown";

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
	kind: string;
	intro: string;
	levels: Level[];
}

export function subjectFor(q: QuestionInfo, token: string): string {
	return `${q.id} · ${q.title} [#${token}]`;
}

const COMMANDS = [
	"Reply with your code (or pseudocode, or a plan). Feedback comes back in this thread.",
	"Stuck? Reply `step` to walk through it one step at a time, or `stuck:` followed by what's confusing you to talk it through.",
	"Or one word: `hint`, `primer` (the idea behind it), `starter` (starter code), `answer` (the model answer), `skip` (next level) or `next` (a new question).",
].join("\n\n");

/** The training wheels that come with a level, depending on your tier. */
export interface LevelHelp {
	primer?: string;
	starter?: string;
}

function helpBlock(help?: LevelHelp): string[] {
	if (!help) return [];
	const out: string[] = [];
	// Primers usually open with their own heading; only label the ones that don't.
	if (help.primer)
		out.push(
			...(help.primer.trimStart().startsWith("#")
				? []
				: ["### Before you start"]),
			help.primer,
		);
	if (help.starter) out.push("### Starter code", fence(help.starter));
	return out;
}

/** The fence is longer than any backtick run inside, so pasted fences can't close it early. */
function fence(code: string): string {
	const longest = Math.max(
		0,
		...(code.match(/`+/g) ?? []).map((r) => r.length),
	);
	const ticks = "`".repeat(Math.max(3, longest + 1));
	return `${ticks}ts\n${code.trim()}\n${ticks}`;
}

function levelBlock(q: QuestionInfo, n: number): string {
	const l = q.levels[n - 1];
	const of = q.levels.length > 1 ? ` of ${q.levels.length}` : "";
	return `### Level ${n}${of} · ${l.name}\n\n${l.prompt}`;
}

export function questionEmail(
	q: QuestionInfo,
	token: string,
	appUrl: string,
	help?: LevelHelp,
): Email {
	const meta = `${q.topic} · ${q.difficulty}${q.levels.length > 1 ? ` · ${q.levels.length} levels` : ""}`;
	const md = [
		`## ${q.title}`,
		`_${meta}_`,
		q.intro,
		levelBlock(q, 1),
		...helpBlock(help),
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
	answer: string;
	feedback: Feedback;
	outcome:
		| { kind: "retry" }
		| { kind: "advance"; next: number }
		| { kind: "finished"; score: number };
	nextHelp?: LevelHelp;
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
	// UI tickets have no Big O; the grader writes about state there instead.
	const costTitle = q.kind === "UI" ? "State and rendering" : "Complexity";
	parts.push(`**${costTitle}**\n\n${f.complexity}`);
	parts.push(`**Going further**\n\n${f.goingFurther}`);
	// Your submission, so you can copy it into the next reply without digging through sent mail.
	parts.push(`**Your answer**\n\n${fence(opts.answer)}`);

	if (outcome.kind === "retry") {
		parts.push(
			"***",
			`${level < q.levels.length ? `Level ${level + 1} unlocks` : "The question is done"} at 3/5 or above. Reply with a revised answer, or \`hint\`, \`answer\` or \`skip\`.`,
		);
	} else {
		parts.push("***", `### Model answer · Level ${level}`, lvl.answer);
		if (outcome.kind === "advance") {
			parts.push(
				"***",
				levelBlock(q, outcome.next),
				...helpBlock(opts.nextHelp),
				"***",
				COMMANDS,
			);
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

export function skipEmail(opts: {
	q: QuestionInfo;
	token: string;
	appUrl: string;
	level: number;
	outcome:
		| { kind: "retry" }
		| { kind: "advance"; next: number }
		| { kind: "finished"; score: number };
	nextHelp?: LevelHelp;
}): Email {
	const { q, level, outcome } = opts;
	const parts = [
		`Skipped level ${level}. Here's its model answer.`,
		`### Model answer · Level ${level}`,
		q.levels[level - 1].answer,
		"***",
	];
	if (outcome.kind === "advance") {
		parts.push(
			levelBlock(q, outcome.next),
			...helpBlock(opts.nextHelp),
			"***",
			COMMANDS,
		);
	} else if (outcome.kind === "finished") {
		parts.push(
			`**Done.** ${q.title}: ${outcome.score}/5. Reply \`next\` for another question.`,
		);
	}
	return build(
		`Re: ${subjectFor(q, opts.token)}`,
		parts.join("\n\n"),
		opts.appUrl,
		q.id,
	);
}

export function stepEmail(opts: {
	q: QuestionInfo;
	token: string;
	appUrl: string;
	level: number;
	opened: number;
	total: number;
	step: GuideStep | null;
	previous: GuideStep | null;
}): Email {
	const parts: string[] = [];
	if (opts.previous) {
		parts.push(
			`### Step ${opts.opened - 1}: ${opts.previous.title}, worked through`,
			opts.previous.reveal,
		);
	}
	if (opts.step) {
		if (opts.previous) parts.push("***");
		parts.push(
			`### Step ${opts.opened} of ${opts.total}: ${opts.step.title}`,
			opts.step.task,
			"***",
			"Have a go, then reply `step` to see how to think about it and get the next one. Or reply `stuck:` with what's confusing you.",
		);
	} else {
		parts.push(
			"***",
			`That's the whole walkthrough for level ${opts.level}. Reply with your code when you're ready, or \`stuck:\` if something still isn't clicking.`,
		);
	}
	return build(
		`Re: ${subjectFor(opts.q, opts.token)}`,
		parts.join("\n\n"),
		opts.appUrl,
		opts.q.id,
	);
}

export function primerEmail(opts: {
	q: QuestionInfo;
	token: string;
	appUrl: string;
	level: number;
	primer: string;
}): Email {
	const md = [
		`### The idea behind level ${opts.level}`,
		opts.primer,
		"***",
		"Reply `step` to walk through it, or `starter` for starter code.",
	].join("\n\n");
	return build(
		`Re: ${subjectFor(opts.q, opts.token)}`,
		md,
		opts.appUrl,
		opts.q.id,
	);
}

export function starterEmail(opts: {
	q: QuestionInfo;
	token: string;
	appUrl: string;
	level: number;
	starter: string;
}): Email {
	const md = [
		`### Starter code · level ${opts.level}`,
		"Fill in the TODOs, then reply with the whole thing.",
		fence(opts.starter),
	].join("\n\n");
	return build(
		`Re: ${subjectFor(opts.q, opts.token)}`,
		md,
		opts.appUrl,
		opts.q.id,
	);
}

export function tutorEmail(opts: {
	q: QuestionInfo;
	token: string;
	appUrl: string;
	reply: string;
}): Email {
	const md = [
		opts.reply,
		"***",
		"Reply `stuck:` to keep talking it through, `step` for the walkthrough, or send your code when you're ready.",
	].join("\n\n");
	return build(
		`Re: ${subjectFor(opts.q, opts.token)}`,
		md,
		opts.appUrl,
		opts.q.id,
	);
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
