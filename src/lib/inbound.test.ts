import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { type Db, getDb } from "#/db";
import { attempts, lessons, messages, runs } from "#/db/schema";
import { SAMPLE_BANK } from "#/test/fixtures";
import { upsertSql } from "../../scripts/seed-sql";
import { prepareNext, sendDaily } from "./daily";
import type { Discussant, LessonWriter } from "./discuss";
import { handleInbound, isTrustedSender } from "./inbound";
import { parseQuestions } from "./questions-md";
import { getFocus, setFocus, upcoming } from "./runs";

/**
 * End to end against a real (local, throwaway) D1: the daily send, then replies
 * arriving as raw email, with a fake grader and a fake outbound mailer.
 */

const OWNER = "me@example.com";
const DMARC_PASS =
	"mx.cloudflare.net; dkim=pass header.d=example.com; spf=pass; dmarc=pass header.from=example.com";

let proxy: Awaited<ReturnType<typeof getPlatformProxy<Cloudflare.Env>>>;
let db: Db;
const sent: { to?: string; subject: string; text?: string; reply: boolean }[] =
	[];
let lessonCalls = 0;
const writeLesson: LessonWriter = async ({ title }) => {
	lessonCalls++;
	return {
		body: `## The problem\n\nLESSON body for ${title}`,
		questions: [
			{ question: `QUESTION one for ${title}`, notes: "NOTES one" },
			{ question: `QUESTION two for ${title}`, notes: "NOTES two" },
		],
	};
};
const discussSaw: string[][] = [];
const discuss: Discussant = async (input) => {
	discussSaw.push(input.conversation.map((m) => `${m.role}: ${m.content}`));
	return `DISCUSSION reply ${input.conversation.length}`;
};
let counter = 0;
const env = {
	OWNER_EMAIL: OWNER,
	FROM_EMAIL: "coding@mail.example.com",
	FROM_NAME: "coding",
	APP_URL: "https://example.com/coding",
	EMAIL: {
		send: async (m: { to: string; subject: string; text?: string }) => {
			sent.push({ to: m.to, subject: m.subject, text: m.text, reply: false });
			return { messageId: `<out-${++counter}@mail.example.com>` };
		},
	} as unknown as SendEmail,
};

beforeAll(async () => {
	proxy = await getPlatformProxy<Cloudflare.Env>({
		persist: { path: mkdtempSync(join(tmpdir(), "coding-test-")) },
	});
	for (const file of readdirSync("drizzle")
		.filter((f) => f.endsWith(".sql"))
		.sort()) {
		for (const stmt of readFileSync(join("drizzle", file), "utf8").split(
			"--> statement-breakpoint",
		)) {
			if (stmt.trim()) await proxy.env.DB.prepare(stmt).run();
		}
	}
	for (const stmt of upsertSql(parseQuestions(SAMPLE_BANK)).split("\n")) {
		await proxy.env.DB.prepare(stmt).run();
	}
	db = getDb(proxy.env.DB);
}, 30_000);

afterAll(() => proxy?.dispose());

function inbound(opts: {
	body: string;
	subject?: string;
	inReplyTo?: string;
	from?: string;
	auth?: string;
}) {
	const raw = [
		`From: ${opts.from ?? OWNER}`,
		"To: coding@mail.example.com",
		`Subject: ${opts.subject ?? "Re: something"}`,
		...(opts.inReplyTo
			? [`In-Reply-To: ${opts.inReplyTo}`, `References: ${opts.inReplyTo}`]
			: []),
		"Content-Type: text/plain; charset=utf-8",
		"",
		opts.body,
	].join("\r\n");
	const headers = new Headers({
		"authentication-results": opts.auth ?? DMARC_PASS,
		subject: opts.subject ?? "",
	});
	let rejected: string | null = null;
	const message = {
		from: opts.from ?? OWNER,
		to: "coding@mail.example.com",
		headers,
		raw: new Response(raw).body,
		rawSize: raw.length,
		canBeForwarded: true,
		setReject: (r: string) => {
			rejected = r;
		},
		forward: async () => ({ messageId: "" }),
		reply: async (m: { subject: string; text?: string }) => {
			sent.push({ subject: m.subject, text: m.text, reply: true });
			return { messageId: `<reply-${++counter}@mail.example.com>` };
		},
	} as unknown as ForwardableEmailMessage;
	return {
		run: () => handleInbound({ message, db, env, writeLesson, discuss }),
		rejected: () => rejected,
	};
}

describe("inbound replies", () => {
	let token = "";

	it("sends the chosen kind first, falling back to any while none is free", async () => {
		// The migration starts on UI, and the sample bank has none, so any kind goes.
		expect(await getFocus({ db })).toBe("UI");
		await setFocus({ db }, "Build");
		expect(await upcoming({ db }, 2)).toEqual(["CTR", "PRS"]);
		await setFocus({ db }, null);
		expect(await upcoming({ db }, 2)).toEqual(["PRS", "CTR"]);
	});

	it("sends the easiest unseen question first, as a lesson with questions", async () => {
		const r = await sendDaily({ db, env, writeLesson });
		expect(r).toMatchObject({ sent: true, questionId: "PRS" });
		if (r.sent) token = r.token;
		expect(sent.at(-1)?.subject).toBe(`PRS · Pairs [#${token}]`);
		expect(sent.at(-1)?.text).toContain("LESSON body for Pairs");
		expect(sent.at(-1)?.text).toContain("1. QUESTION one for Pairs");
		expect(sent.at(-1)?.text).toContain(`${env.APP_URL}/q/PRS`);
		expect(sent.at(-1)?.text).not.toContain("NOTES one");
		const stored = await db.select().from(lessons);
		expect(stored).toHaveLength(1);
	});

	it("writes the next question's lesson ahead, so `next` doesn't wait", async () => {
		expect(await prepareNext({ db, writeLesson })).toEqual(["CTR"]);
		expect(await db.select().from(lessons)).toHaveLength(2);
		expect(lessonCalls).toBe(2);
	});

	it("doesn't keep a placeholder lesson, so a real one comes later", async () => {
		const ctr = eq(lessons.questionId, "CTR");
		const [kept] = await db.select().from(lessons).where(ctr);
		await db.delete(lessons).where(ctr);
		let calls = 0;
		const placeholder: LessonWriter = async ({ title }) => {
			calls++;
			return {
				placeholder: true,
				body: `Placeholder for ${title}`,
				questions: [],
			};
		};
		await prepareNext({ db, writeLesson: placeholder });
		expect(calls).toBe(1);
		expect(await db.select().from(lessons).where(ctr)).toHaveLength(0);
		await db.insert(lessons).values(kept);
	});

	it("rejects mail that isn't from the owner or failed DMARC", async () => {
		const stranger = inbound({ body: "hello", from: "x@evil.com" });
		expect(await stranger.run()).toBe("rejected");
		expect(stranger.rejected()).toBeTruthy();
		const spoofed = inbound({
			body: "hello",
			auth: "mx.cloudflare.net; dmarc=fail",
		});
		expect(await spoofed.run()).toBe("rejected");
		expect(
			isTrustedSender(
				{
					from: OWNER,
					headers: new Headers({
						"authentication-results": "other.mx; dmarc=pass",
					}),
				},
				OWNER,
			),
		).toBe(false);
	});

	it("routes a reply by In-Reply-To and discusses it, without a score", async () => {
		const r = await inbound({
			body: "I'd store each number's complement in a Map.\n\nOn Mon, 1 Dec 2026, coding <coding@mail.example.com> wrote:\n> PRS",
			inReplyTo: "<out-1@mail.example.com>",
			subject: "Re: whatever",
		}).run();
		expect(r).toBe("discussed");
		expect(sent.at(-1)).toMatchObject({ reply: true });
		expect(sent.at(-1)?.text).toContain("DISCUSSION reply 1");
		expect(sent.at(-1)?.text).toContain(`${env.APP_URL}/q/PRS`);
		expect(await db.select().from(attempts)).toHaveLength(0);
	});

	it("keeps the conversation going in the thread, and reuses the lesson", async () => {
		const subject = `Re: PRS · Pairs [#${token}]`;
		expect(await inbound({ body: "stuck: why not sort?", subject }).run()).toBe(
			"discussed",
		);
		expect(discussSaw.at(-1)).toEqual([
			"you: I'd store each number's complement in a Map.",
			"tutor: DISCUSSION reply 1",
			"you: why not sort?",
		]);
		expect(lessonCalls).toBe(2);
		const stored = await db.select().from(messages);
		expect(stored.every((m) => m.level === 0)).toBe(true);
	});

	it("doesn't grade code: it's discussed, and the code goes on the site", async () => {
		const subject = `Re: PRS · Pairs [#${token}]`;
		expect(
			await inbound({ body: "const seen = new Map();", subject }).run(),
		).toBe("discussed");
		expect(await db.select().from(attempts)).toHaveLength(0);
		const run = await db.query.runs.findFirst();
		expect(run).toMatchObject({ status: "active", level: 1 });
	});

	it("points the old help commands to the site", async () => {
		const subject = `Re: PRS · Pairs [#${token}]`;
		for (const body of ["hint", "step", "answer", "skip"]) {
			expect(await inbound({ body, subject }).run()).toMatch(
				/^pointed to site/,
			);
			expect(sent.at(-1)?.text).toContain(`${env.APP_URL}/q/PRS`);
		}
	});

	it("`next` sends another question", async () => {
		expect(await inbound({ body: "next" }).run()).toBe("sent CTR");
		expect(await db.select().from(runs)).toHaveLength(2);
		expect(lessonCalls).toBe(2); // written ahead, not now
		expect(sent.at(-1)?.text).toContain("LESSON body for Counter");
	});

	it("explains when it can't find the question", async () => {
		expect(
			await inbound({ body: "some thoughts", subject: "Re: hello" }).run(),
		).toBe("no run");
		expect(sent.at(-1)?.text).toContain("couldn't tell which question");
	});
});
