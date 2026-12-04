import { eq } from "drizzle-orm";
import type { Db } from "#/db";
import { questions } from "#/db/schema";
import { type Lesson, type LessonWriter, lessonFor } from "./discuss";
import { questionEmail } from "./emails";
import { type MailEnv, sendMail } from "./mailer";
import { startNext, upcoming } from "./runs";

/**
 * The daily email: pick the next question, start a run, and mail a lesson on
 * its ideas. Runs from the cron, `/api/cron/daily`, the
 * `next` reply, and "Email me one now". Unfinished questions stay open; a new
 * one arrives regardless.
 */
export async function sendDaily(opts: {
	db: Db;
	env: MailEnv & { APP_URL: string };
	writeLesson: LessonWriter;
}): Promise<
	{ sent: false } | { sent: true; questionId: string; token: string }
> {
	const started = await startNext({ db: opts.db });
	if (!started) return { sent: false };
	const { run, question } = started;
	// If Claude can't write the lesson, the email still goes, asking for an approach.
	let lesson: Lesson | null = null;
	try {
		lesson = await lessonFor(opts, question);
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

/**
 * Writes the lessons for the next questions ahead of time, so that a `next`
 * reply or "Email me one now" doesn't wait minutes for one. The email handler
 * must finish before the sending mail server times out, or it can retry and
 * start a second run. Runs after the daily send, in the cron.
 */
export async function prepareNext(
	opts: { db: Db; writeLesson: LessonWriter },
	count = 2,
): Promise<string[]> {
	const ids = await upcoming(opts, count);
	for (const id of ids) {
		const question = await opts.db.query.questions.findFirst({
			where: eq(questions.id, id),
		});
		if (!question) continue;
		try {
			await lessonFor(opts, question);
		} catch (err) {
			console.error("lesson ahead", id, err);
		}
	}
	return ids;
}
