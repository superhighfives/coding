import { eq, max } from "drizzle-orm";
import type { Db } from "#/db";
import { essayEmails } from "#/db/schema";
import { essayEmail } from "./emails";
import { ESSAYS, essayLinks, pickEssay } from "./essays";
import { type MailEnv, sendMail } from "./mailer";

/**
 * The daily email: the next essay. Runs from the cron, `/api/cron/daily`, the
 * `next` reply, and "Email me one now". Questions start on the site, from the
 * essay's links.
 */
export async function sendDaily(opts: {
	db: Db;
	env: MailEnv & { APP_URL: string };
	now?: number;
}): Promise<{ sent: false } | { sent: true; essay: string }> {
	const rows = await opts.db
		.select({ slug: essayEmails.essaySlug, at: max(essayEmails.createdAt) })
		.from(essayEmails)
		.where(eq(essayEmails.kind, "essay"))
		.groupBy(essayEmails.essaySlug);
	const sent = new Map(rows.map((r) => [r.slug, r.at?.getTime() ?? 0]));
	const picked = pickEssay(ESSAYS, sent);
	if (!picked) return { sent: false };
	const { essay, review } = picked;
	// Tomorrow's is the one picked once today's counts as sent.
	const next = pickEssay(
		ESSAYS,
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
