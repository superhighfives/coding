import { inArray } from "drizzle-orm";
import PostalMime from "postal-mime";
import type { Db } from "#/db";
import { emails, essayEmails } from "#/db/schema";
import { questionById } from "./bank";
import { sendDaily } from "./daily";
import { type DiscussDeps, discussReply } from "./discuss";
import {
	discussionEmail,
	essayDiscussionEmail,
	noticeEmail,
	replySubject,
} from "./emails";
import { discussEssayReply, type EssayDiscussDeps } from "./essay-discuss";
import { type Essay, essayFromSubject, findEssay } from "./essays";
import { type MailEnv, sendMail } from "./mailer";
import {
	htmlToText,
	parseReply,
	questionIdFromSubject,
	referencedIds,
	tokenFromSubject,
} from "./reply";
import { activeRunFor, loadRun, startRun } from "./runs";

/**
 * Handles a reply that Email Routing hands to the Worker. Only mail from
 * OWNER_EMAIL that passed DMARC (as stamped by Cloudflare's MX) gets through:
 * anything else is rejected before it can trigger a send or an API call.
 *
 * Email is for talking through ideas. A reply to an essay gets a conversation
 * about it; a reply to an older question email gets a discussion of the
 * question. Code is written and graded on the site.
 */

export type InboundEnv = MailEnv & { APP_URL: string };

export async function handleInbound(
	opts: {
		message: ForwardableEmailMessage;
		env: InboundEnv;
	} & Pick<DiscussDeps, "db" | "discuss"> &
		Pick<EssayDiscussDeps, "discussEssay">,
): Promise<string> {
	const { message, db, env } = opts;

	if (!isTrustedSender(message, env.OWNER_EMAIL)) {
		message.setReject("Not accepted");
		return "rejected";
	}

	const raw = await new Response(message.raw).arrayBuffer();
	const mail = await PostalMime.parse(raw);
	const body = mail.text ?? (mail.html ? htmlToText(mail.html) : "");
	const reply = parseReply(body);
	const subject = mail.subject ?? message.headers.get("subject") ?? "";
	const respond = (
		email: Parameters<typeof sendMail>[0]["email"],
		runId?: number,
		kind = "notice",
		essaySlug?: string,
	) => sendMail({ db, env, email, runId, essaySlug, kind, reply: message });

	if (reply.kind === "next") {
		const sent = await sendDaily({ db, env });
		if (!sent.sent) {
			await respond(
				noticeEmail(
					replySubject(subject),
					"There's nothing new to send. Every question already has a run going, or there are no essays yet.",
					env.APP_URL,
				),
			);
		}
		if (!sent.sent) return "nothing to send";
		return `sent ${"essay" in sent ? sent.essay : sent.questionId}`;
	}

	const headers = {
		inReplyTo: mail.inReplyTo ?? message.headers.get("in-reply-to"),
		references: mail.references ?? message.headers.get("references"),
		subject,
	};
	const essay = await findEssayThread(db, headers);
	if (essay) {
		const notice = (md: string) =>
			respond(
				noticeEmail(replySubject(subject), md, env.APP_URL),
				undefined,
				"notice",
				essay.slug,
			);
		if (reply.kind === "empty") {
			await notice(
				"That reply looked empty. Write your thoughts above the quoted text and send it again.",
			);
			return "empty";
		}
		if (reply.kind !== "tutor" && reply.kind !== "submit") {
			await notice(
				`Hints, starter code and the model answers live with each question on the site. This essay's are under "Push yourself" on [its page](${env.APP_URL}/essays/${essay.slug}). Reply here with your thoughts any time.`,
			);
			return `pointed to site (${reply.kind})`;
		}
		try {
			const answer = await discussEssayReply(
				{ db, discussEssay: opts.discussEssay },
				essay,
				reply.text,
			);
			await respond(
				essayDiscussionEmail({
					essay,
					subject,
					appUrl: env.APP_URL,
					reply: answer,
				}),
				undefined,
				"discussion",
				essay.slug,
			);
			return "discussed essay";
		} catch (err) {
			const reason = err instanceof Error ? err.message : String(err);
			await notice(
				`Something went wrong replying to that: ${reason}\n\nSend it again to try again.`,
			);
			return `error: ${reason}`;
		}
	}

	const found = await findRun(db, headers);
	if (!found) {
		await respond(
			noticeEmail(
				replySubject(subject),
				"I couldn't tell which essay or question this is for. Reply to its own email, or reply `next` for the next essay.",
				env.APP_URL,
			),
		);
		return "no run";
	}
	const { run, question } = found;
	const link = `${env.APP_URL}/q/${question.id}`;

	switch (reply.kind) {
		case "empty":
			await respond(
				noticeEmail(
					replySubject(subject),
					"That reply looked empty. Write your thinking above the quoted text and send it again.",
					env.APP_URL,
				),
				run.id,
			);
			return "empty";
		// The level-by-level help lives on the site now, next to the editor.
		case "hint":
		case "answer":
		case "step":
		case "primer":
		case "starter":
		case "next-level":
			await respond(
				noticeEmail(
					replySubject(subject),
					`Hints, the walkthrough, starter code and the model answers are on the site now, next to the editor: [${question.id} · ${question.title}](${link}). Reply here with your thinking any time.`,
					env.APP_URL,
				),
				run.id,
			);
			return `pointed to site (${reply.kind})`;
		case "tutor":
		case "submit":
			try {
				const answer = await discussReply(
					{ db, discuss: opts.discuss },
					run,
					question,
					reply.text,
				);
				await respond(
					discussionEmail({
						q: question,
						subject,
						appUrl: env.APP_URL,
						reply: answer,
					}),
					run.id,
					"discussion",
				);
				return "discussed";
			} catch (err) {
				const reason = err instanceof Error ? err.message : String(err);
				await respond(
					noticeEmail(
						replySubject(subject),
						`Something went wrong replying to that: ${reason}\n\nSend it again to try again.`,
						env.APP_URL,
					),
					run.id,
				);
				return `error: ${reason}`;
			}
	}
}

/** The essay a reply is about: by In-Reply-To/References, then by its subject. */
async function findEssayThread(
	db: Db,
	h: { inReplyTo?: string | null; references?: string | null; subject: string },
): Promise<Essay | undefined> {
	const ids = referencedIds(h);
	if (ids.length) {
		const rows = await db
			.select({ messageId: essayEmails.messageId, slug: essayEmails.essaySlug })
			.from(essayEmails)
			.where(inArray(essayEmails.messageId, ids));
		const bySlug = new Map(rows.map((r) => [r.messageId, r.slug]));
		const slug = ids.map((id) => bySlug.get(id)).find((s) => s !== undefined);
		if (slug) return findEssay(slug);
	}
	return essayFromSubject(h.subject);
}

/**
 * In-Reply-To/References first, then the token in the subject. If the run is
 * gone (a reset deletes runs), the subject still names the question, and the
 * lesson comes from its file, so the reply carries on in the question's
 * active run, or a new one.
 */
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
	const found = token ? await loadRun({ db }, { token }) : null;
	if (found) return found;
	const questionId = questionIdFromSubject(h.subject);
	if (!questionId) return null;
	const question = await questionById(questionId);
	if (!question) return null;
	const active = await activeRunFor({ db }, questionId);
	return active ? { run: active, question } : startRun({ db }, questionId);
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
