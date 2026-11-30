import { inArray } from "drizzle-orm";
import PostalMime from "postal-mime";
import type { Db } from "#/db";
import { emails } from "#/db/schema";
import { sendDaily } from "./daily";
import {
	answerEmail,
	feedbackEmail,
	hintEmail,
	noticeEmail,
	primerEmail,
	skipEmail,
	starterEmail,
	stepEmail,
	tutorEmail,
} from "./emails";
import type { Grader } from "./grader";
import type { GuideWriter } from "./guide";
import { askTutor, guideFor, nextStep, noteHelp, upfrontHelp } from "./learn";
import { type MailEnv, sendMail } from "./mailer";
import {
	htmlToText,
	parseReply,
	referencedIds,
	tokenFromSubject,
} from "./reply";
import { advance, loadRun, revealAnswer, revealHint, submit } from "./runs";
import type { Tutor } from "./tutor";

/**
 * Handles a reply that Email Routing hands to the Worker. Only mail from
 * OWNER_EMAIL that passed DMARC (as stamped by Cloudflare's MX) gets through:
 * anything else is rejected before it can trigger a send or an API call.
 */

export type InboundEnv = MailEnv & { APP_URL: string };

export async function handleInbound(opts: {
	message: ForwardableEmailMessage;
	db: Db;
	env: InboundEnv;
	grade: Grader;
	writeGuide: GuideWriter;
	tutor: Tutor;
}): Promise<string> {
	const { message, db, env, grade, writeGuide, tutor } = opts;

	if (!isTrustedSender(message, env.OWNER_EMAIL)) {
		message.setReject("Not accepted");
		return "rejected";
	}

	const raw = await new Response(message.raw).arrayBuffer();
	const mail = await PostalMime.parse(raw);
	const body = mail.text ?? (mail.html ? htmlToText(mail.html) : "");
	const reply = parseReply(body);
	const subject = mail.subject ?? message.headers.get("subject") ?? "";
	const deps = { db, grade, writeGuide, tutor };
	const respond = (
		email: Parameters<typeof sendMail>[0]["email"],
		runId?: number,
		kind = "notice",
	) => sendMail({ db, env, email, runId, kind, reply: message });

	if (reply.kind === "next") {
		const sent = await sendDaily({ db, env, writeGuide });
		if (!sent.sent) {
			await respond(
				noticeEmail(
					`Re: ${subject}`,
					"The question bank is empty. Seed it first.",
					env.APP_URL,
				),
			);
		}
		return sent.sent ? `sent ${sent.questionId}` : "bank empty";
	}

	const found = await findRun(db, {
		inReplyTo: mail.inReplyTo ?? message.headers.get("in-reply-to"),
		references: mail.references ?? message.headers.get("references"),
		subject,
	});
	if (!found) {
		await respond(
			noticeEmail(
				`Re: ${subject}`,
				"I couldn't tell which question this is for. Reply to the question's own email (its subject ends in a code like `[#k3x9q2]`), or reply `next` for a new one.",
				env.APP_URL,
			),
		);
		return "no run";
	}
	const { run, question } = found;
	const ctx = { q: question, token: run.token, appUrl: env.APP_URL };

	if (run.status === "done") {
		await respond(
			noticeEmail(
				`Re: ${subject}`,
				`You've finished ${question.title}. It'll come back around later if it's one of your lower scores. Reply \`next\` for a new question.`,
				env.APP_URL,
			),
			run.id,
		);
		return "already done";
	}

	switch (reply.kind) {
		case "empty":
			await respond(
				noticeEmail(
					`Re: ${subject}`,
					"That reply looked empty. Paste your code above the quoted text and send it again.",
					env.APP_URL,
				),
				run.id,
			);
			return "empty";
		case "hint": {
			const shown = await revealHint(deps, run, question);
			await respond(
				hintEmail({ ...ctx, level: run.level, shown }),
				run.id,
				"hint",
			);
			return `hint ${shown}`;
		}
		case "answer":
			await revealAnswer(deps, run);
			await respond(
				answerEmail({ ...ctx, level: run.level }),
				run.id,
				"answer",
			);
			return "answer";
		case "step": {
			const result = await nextStep(deps, run, question);
			await respond(
				stepEmail({ ...ctx, level: run.level, ...result }),
				run.id,
				"step",
			);
			return `step ${result.opened}`;
		}
		case "primer":
		case "starter": {
			const guide = await guideFor(deps, question, run.level);
			await noteHelp(deps, run, (u) => ({ ...u, [reply.kind]: true }));
			await respond(
				reply.kind === "primer"
					? primerEmail({ ...ctx, level: run.level, primer: guide.primer })
					: starterEmail({ ...ctx, level: run.level, starter: guide.starter }),
				run.id,
				reply.kind,
			);
			return reply.kind;
		}
		case "tutor": {
			const answer = await askTutor(deps, run, question, reply.text, "email");
			await respond(tutorEmail({ ...ctx, reply: answer }), run.id, "tutor");
			return "tutor";
		}
		case "next-level": {
			const outcome = await advance(deps, run, question);
			const nextHelp =
				outcome.kind === "advance"
					? await upfrontHelp(deps, run, question, outcome.next)
					: undefined;
			await respond(
				skipEmail({ ...ctx, level: run.level, outcome, nextHelp }),
				run.id,
				"skip",
			);
			return `skip ${outcome.kind}`;
		}
		case "submit": {
			try {
				const result = await submit(deps, run, question, reply.text, "email");
				const nextHelp =
					result.outcome.kind === "advance"
						? await upfrontHelp(deps, run, question, result.outcome.next)
						: undefined;
				await respond(
					feedbackEmail({ ...ctx, ...result, answer: reply.text, nextHelp }),
					run.id,
					"feedback",
				);
				return `graded ${result.feedback.score}`;
			} catch (err) {
				const reason = err instanceof Error ? err.message : String(err);
				await respond(
					noticeEmail(
						`Re: ${subject}`,
						`Something went wrong grading that: ${reason}\n\nReply with the same answer to try again.`,
						env.APP_URL,
					),
					run.id,
				);
				return `error: ${reason}`;
			}
		}
	}
}

/** In-Reply-To/References first, then the token in the subject. */
async function findRun(
	db: Db,
	h: { inReplyTo?: string | null; references?: string | null; subject: string },
) {
	const ids = referencedIds(h);
	if (ids.length) {
		const rows = await db
			.select({ messageId: emails.messageId, runId: emails.runId })
			.from(emails)
			.where(inArray(emails.messageId, ids));
		const byId = new Map(rows.map((r) => [r.messageId, r.runId]));
		const runId = ids.map((id) => byId.get(id)).find((r) => r !== undefined);
		if (runId !== undefined) return loadRun({ db }, { id: runId });
	}
	const token = tokenFromSubject(h.subject);
	return token ? loadRun({ db }, { token }) : null;
}

/**
 * The envelope sender must be the owner, and Cloudflare's MX must have seen a
 * DMARC pass, so a forged From can't drive the app.
 */
export function isTrustedSender(
	message: Pick<ForwardableEmailMessage, "from" | "headers">,
	owner: string,
): boolean {
	if (message.from.toLowerCase() !== owner.toLowerCase()) return false;
	const results = message.headers.get("authentication-results") ?? "";
	return /mx\.cloudflare\.net;[\s\S]*\bdmarc=pass\b/i.test(results);
}
