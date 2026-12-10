import { eq, max } from "drizzle-orm";
import type { Db } from "#/db";
import { essayEmails } from "#/db/schema";
import { lessonFor } from "./discuss";
import { essayEmail, questionEmail } from "./emails";
import { essayLinks, essaysOfKind, pickEssay } from "./essays";
import type { Lesson } from "./lesson";
import { type MailEnv, sendMail } from "./mailer";
import { getDaily, getFocus, startNext } from "./runs";

type DailyOpts = {
	db: Db;
	env: MailEnv & { APP_URL: string };
	now?: number;
};

export type DailyResult =
	| { sent: false }
	| { sent: true; essay: string }
	| { sent: true; questionId: string; token: string };

/**
 * The daily email: an essay, or a question if the home page asks for
 * questions. Both are of the kind the home page asks for, or any kind. Runs
 * from the cron, `/api/cron/daily`, the `next` reply, and "Email me one now".
 */
export async function sendDaily(opts: DailyOpts): Promise<DailyResult> {
	return (await getDaily({ db: opts.db })) === "questions"
		? sendQuestion(opts)
		: sendEssay(opts);
}

/** When each essay was last sent, in ms, by slug. Essays never sent are missing. */
export async function essaySends(db: Db): Promise<Map<string, number>> {
	const rows = await db
		.select({ slug: essayEmails.essaySlug, at: max(essayEmails.createdAt) })
		.from(essayEmails)
		.where(eq(essayEmails.kind, "essay"))
		.groupBy(essayEmails.essaySlug);
	return new Map(rows.map((r) => [r.slug, r.at?.getTime() ?? 0]));
}

/**
 * The next essay of the chosen kind. Questions start on the site, from the
 * essay's links.
 */
async function sendEssay(opts: DailyOpts): Promise<DailyResult> {
	const essays = essaysOfKind(await getFocus({ db: opts.db }));
	const sent = await essaySends(opts.db);
	const picked = pickEssay(essays, sent);
	if (!picked) return { sent: false };
	const { essay, review } = picked;
	// Tomorrow's is the one picked once today's counts as sent.
	const next = pickEssay(
		essays,
		sent.set(essay.slug, opts.now ?? Date.now()),
	)?.essay;
	await sendMail({
		db: opts.db,
		env: opts.env,
		email: essayEmail(essay, {
			appUrl: opts.env.APP_URL,
			links: essayLinks(essay),
			review,
			next: next?.slug === essay.slug ? undefined : next,
		}),
		essaySlug: essay.slug,
		kind: "essay",
	});
	return { sent: true, essay: essay.slug };
}

/**
 * The next question of the chosen kind: start a run and mail a lesson on its
 * ideas. Unfinished questions stay open; a new one arrives regardless.
 */
async function sendQuestion(opts: DailyOpts): Promise<DailyResult> {
	const started = await startNext({ db: opts.db });
	if (!started) return { sent: false };
	const { run, question } = started;
	// If Claude can't write the lesson, the email still goes, asking for an approach.
	let lesson: Lesson | null = null;
	try {
		lesson = await lessonFor(question);
	} catch (err) {
		console.error("lesson", question.id, err);
	}
	await sendMail({
		db: opts.db,
		env: opts.env,
		email: questionEmail(question, run.token, opts.env.APP_URL, lesson),
		runId: run.id,
		kind: "question",
	});
	return { sent: true, questionId: question.id, token: run.token };
}
