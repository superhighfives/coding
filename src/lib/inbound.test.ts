import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { type Db, getDb } from "#/db";
import { attempts, runs } from "#/db/schema";
import { SAMPLE_BANK } from "#/test/fixtures";
import { upsertSql } from "../../scripts/seed-sql";
import { sendDaily } from "./daily";
import type { Grader } from "./grader";
import { handleInbound, isTrustedSender } from "./inbound";
import { parseQuestions } from "./questions-md";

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
let nextScore = 4;
const grade: Grader = async () => ({
	score: nextScore,
	summary: `Scored ${nextScore}.`,
	works: [],
	issues: [],
	complexity: "O(n).",
	goingFurther: "What next?",
});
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
		run: () => handleInbound({ message, db, env, grade }),
		rejected: () => rejected,
	};
}

describe("inbound replies", () => {
	let token = "";

	it("sends the easiest unseen question first", async () => {
		const r = await sendDaily({ db, env });
		expect(r).toMatchObject({ sent: true, questionId: "Q01" });
		if (r.sent) token = r.token;
		expect(sent.at(-1)?.subject).toBe(`Q01 · Pairs [#${token}]`);
	});

	it("rejects mail that isn't from the owner or failed DMARC", async () => {
		const stranger = inbound({ body: "hint", from: "x@evil.com" });
		expect(await stranger.run()).toBe("rejected");
		expect(stranger.rejected()).toBeTruthy();
		const spoofed = inbound({
			body: "hint",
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

	it("routes a reply by In-Reply-To and sends a hint in the thread", async () => {
		const r = await inbound({
			body: "hint",
			inReplyTo: "<out-1@mail.example.com>",
			subject: "Re: whatever",
		}).run();
		expect(r).toBe("hint 1");
		expect(sent.at(-1)).toMatchObject({ reply: true });
		expect(sent.at(-1)?.text).toContain("Hash the complements");
	});

	it("grades an answer and finishes a one-level question", async () => {
		nextScore = 4;
		const r = await inbound({
			body: "const seen = new Map();\n\nOn Mon, 1 Dec 2026, coding <coding@mail.example.com> wrote:\n> Q01",
			subject: `Re: Q01 · Pairs [#${token}]`,
		}).run();
		expect(r).toBe("graded 4");
		expect(sent.at(-1)?.text).toContain("Done.");
		const [row] = await db.select().from(attempts);
		expect(row.answer).toBe("const seen = new Map();");
		const run = await db.query.runs.findFirst();
		expect(run).toMatchObject({ status: "done", score: 4 });
	});

	it("a low score keeps you on the level; skip moves on", async () => {
		const next = await sendDaily({ db, env });
		expect(next).toMatchObject({ sent: true, questionId: "Q02" });
		const subject = next.sent ? `Re: Q02 · Counter [#${next.token}]` : "";

		nextScore = 2;
		expect(await inbound({ body: "let x;", subject }).run()).toBe("graded 2");
		expect(sent.at(-1)?.text).toContain("Level 2 unlocks at 3/5");
		let run = await db.query.runs.findFirst({
			where: (r, { eq }) => eq(r.questionId, "Q02"),
		});
		expect(run?.level).toBe(1);

		expect(await inbound({ body: "skip", subject }).run()).toBe("skip advance");
		expect(sent.at(-1)?.text).toContain("Return the top word.");
		run = await db.query.runs.findFirst({
			where: (r, { eq }) => eq(r.questionId, "Q02"),
		});
		expect(run?.level).toBe(2);

		nextScore = 5;
		expect(await inbound({ body: "sort it", subject }).run()).toBe("graded 5");
		run = await db.query.runs.findFirst({
			where: (r, { eq }) => eq(r.questionId, "Q02"),
		});
		expect(run).toMatchObject({ status: "done", score: 3.5 }); // (2 + 5) / 2
	});

	it("`next` starts a new question; with all seen, the lowest score returns", async () => {
		expect(await inbound({ body: "next" }).run()).toBe("sent Q02");
		const all = await db.select().from(runs);
		expect(all).toHaveLength(3);
	});

	it("explains when it can't find the question", async () => {
		expect(
			await inbound({ body: "some code", subject: "Re: hello" }).run(),
		).toBe("no run");
		expect(sent.at(-1)?.text).toContain("couldn't tell which question");
	});
});
