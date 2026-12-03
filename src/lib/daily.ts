import type { Db } from "#/db";
import type { Concept } from "#/db/schema";
import { type ConceptWriter, conceptsFor } from "./discuss";
import { questionEmail } from "./emails";
import { type MailEnv, sendMail } from "./mailer";
import { startNext } from "./runs";

/**
 * The daily email: pick the next question, start a run, and mail a few
 * questions about its ideas. Runs from the cron, `/api/cron/daily`, the
 * `next` reply, and "Email me one now". Unfinished questions stay open; a new
 * one arrives regardless.
 */
export async function sendDaily(opts: {
	db: Db;
	env: MailEnv & { APP_URL: string };
	writeConcepts: ConceptWriter;
}): Promise<
	{ sent: false } | { sent: true; questionId: string; token: string }
> {
	const started = await startNext({ db: opts.db });
	if (!started) return { sent: false };
	const { run, question } = started;
	// If Claude can't write the questions, the email still goes, asking for an approach.
	let concepts: Concept[] = [];
	try {
		concepts = await conceptsFor(opts, question);
	} catch (err) {
		console.error("concepts", question.id, err);
	}
	await sendMail({
		db: opts.db,
		env: opts.env,
		email: questionEmail(question, run.token, opts.env.APP_URL, concepts),
		runId: run.id,
		kind: "question",
	});
	return { sent: true, questionId: question.id, token: run.token };
}
