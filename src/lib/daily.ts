import type { Db } from "#/db";
import { questionEmail } from "./emails";
import type { GuideWriter } from "./guide";
import { upfrontHelp } from "./learn";
import { type MailEnv, sendMail } from "./mailer";
import { startNext } from "./runs";

/**
 * The daily email: pick the next question, start a run, mail level 1. Runs
 * from the cron, `/api/cron/daily`, the `next` reply, and "Email me one now".
 * Unfinished questions stay open; a new one arrives regardless.
 */
export async function sendDaily(opts: {
	db: Db;
	env: MailEnv & { APP_URL: string };
	writeGuide: GuideWriter;
}): Promise<
	{ sent: false } | { sent: true; questionId: string; token: string }
> {
	const started = await startNext({ db: opts.db });
	if (!started) return { sent: false };
	const { run, question } = started;
	const help = await upfrontHelp(opts, run, question, 1);
	await sendMail({
		db: opts.db,
		env: opts.env,
		email: questionEmail(question, run.token, opts.env.APP_URL, help),
		runId: run.id,
		kind: "question",
	});
	return { sent: true, questionId: question.id, token: run.token };
}
