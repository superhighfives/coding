import type { Db } from "#/db";
import { emails, essayEmails } from "#/db/schema";
import type { Email } from "./emails";
import { normalizeMessageId } from "./reply";

/**
 * Sends to the owner and records the Message-ID against the run or essay, so
 * a reply's In-Reply-To finds its way back. `reply` threads onto an inbound message
 * (Cloudflare sets In-Reply-To and References); otherwise it's a new thread.
 */

export interface MailEnv {
	EMAIL: SendEmail;
	OWNER_EMAIL: string;
	FROM_EMAIL: string;
	FROM_NAME: string;
}

export async function sendMail(opts: {
	db: Db;
	env: MailEnv;
	email: Email;
	runId?: number;
	essaySlug?: string;
	kind: string;
	reply?: ForwardableEmailMessage;
}): Promise<string> {
	const { env, email } = opts;
	const from = { name: env.FROM_NAME, email: env.FROM_EMAIL };
	const body = {
		from,
		subject: email.subject,
		text: email.text,
		html: email.html,
	};
	const result = opts.reply
		? await opts.reply.reply(body)
		: await env.EMAIL.send({ ...body, to: env.OWNER_EMAIL });
	if (opts.runId !== undefined && result?.messageId) {
		await opts.db
			.insert(emails)
			.values({
				messageId: normalizeMessageId(result.messageId),
				runId: opts.runId,
				kind: opts.kind,
				createdAt: new Date(),
			})
			.onConflictDoNothing();
	}
	// Recorded even without a Message-ID: the "essay" rows are what the daily
	// email counts as sent.
	if (opts.essaySlug !== undefined) {
		await opts.db
			.insert(essayEmails)
			.values({
				essaySlug: opts.essaySlug,
				messageId: result?.messageId
					? normalizeMessageId(result.messageId)
					: null,
				kind: opts.kind,
				createdAt: new Date(),
			})
			.onConflictDoNothing();
	}
	return result?.messageId ?? "";
}
