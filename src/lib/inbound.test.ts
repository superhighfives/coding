import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import { type Db, getDb } from "#/db";
import {
	attempts,
	emails,
	essayEmails,
	essayMessages,
	messages,
	runs,
} from "#/db/schema";
import { sendDaily } from "./daily";
import type { Discussant } from "./discuss";
import type { EssayDiscussant } from "./essay-discuss";
import { ESSAYS, essaySubject } from "./essays";
import type { GuideFile } from "./guides";
import { handleInbound, isTrustedSender } from "./inbound";
import { sendMail } from "./mailer";
import {
	clearActiveRun,
	getDaily,
	getFocus,
	setDaily,
	setFocus,
	startRun,
	upcoming,
} from "./runs";

/**
 * End to end against a real (local, throwaway) D1: the daily essay, then
 * replies arriving as raw email, to essays and to older question emails, with
 * fake discussants and a fake outbound mailer.
 */

const OWNER = "me@example.com";
const DMARC_PASS =
	"mx.cloudflare.net; dkim=pass header.d=example.com; spf=pass; dmarc=pass header.from=example.com";

let proxy: Awaited<ReturnType<typeof getPlatformProxy<Cloudflare.Env>>>;
let db: Db;
const sent: { to?: string; subject: string; text?: string; reply: boolean }[] =
	[];
// The bank is SAMPLE_BANK here, not questions/questions.md.
vi.mock("./bank", async () => {
	const { SAMPLE_BANK } = await import("#/test/fixtures");
	const { parseQuestions } = await import("./questions-md");
	const bank = parseQuestions(SAMPLE_BANK);
	const index = bank.map(({ intro: _i, levels, ...meta }) => ({
		...meta,
		levelCount: levels.length,
	}));
	return {
		bankIndex: () => index,
		metaById: (id: string) => index.find((q) => q.id === id) ?? null,
		metaByNum: (num: number) => index.find((q) => q.num === num) ?? null,
		questionById: async (id: string) => bank.find((q) => q.id === id) ?? null,
	};
});
// SAMPLE_BANK's questions aren't in questions/guides/, so their lessons are made here.
vi.mock("./guides", () => {
	const lesson = (title: string) => ({
		tldr: `SHORT version for ${title}`,
		body: `## The problem\n\nLESSON body for ${title}`,
		questions: [
			{ question: `QUESTION one for ${title}`, notes: "NOTES one" },
			{ question: `QUESTION two for ${title}`, notes: "NOTES two" },
		],
	});
	const files: Record<string, GuideFile> = {
		PRS: { lesson: lesson("Pairs"), levels: {} },
		CTR: { lesson: lesson("Counter"), levels: {} },
	};
	return { guideFile: async (id: string) => files[id] ?? null };
});
const discussSaw: string[][] = [];
const discuss: Discussant = async (input) => {
	discussSaw.push(input.conversation.map((m) => `${m.role}: ${m.content}`));
	return `DISCUSSION reply ${input.conversation.length}`;
};
const essaySaw: string[][] = [];
const discussEssay: EssayDiscussant = async (input) => {
	essaySaw.push(input.conversation.map((m) => `${m.role}: ${m.content}`));
	return `ESSAY reply ${input.conversation.length} on ${input.essay.slug}`;
};
let counter = 0;
const env = {
	OWNER_EMAIL: OWNER,
	FROM_EMAIL: "coding@mail.example.com",
	FROM_NAME: "Charlie Gleason",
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
		run: () => handleInbound({ message, db, env, discuss, discussEssay }),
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

	it("still threads replies to a question email sent before essays", async () => {
		// The daily email used to send questions. Their threads still get replies.
		const { run } = await startRun({ db }, "PRS");
		token = run.token;
		await sendMail({
			db,
			env,
			email: { subject: `PRS · Pairs [#${token}]`, text: "PRS", html: "" },
			runId: run.id,
			kind: "question",
		});
		expect(sent.at(-1)?.subject).toBe(`PRS · Pairs [#${token}]`);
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

	it("keeps the conversation going in the thread", async () => {
		const subject = `Re: PRS · Pairs [#${token}]`;
		expect(await inbound({ body: "stuck: why not sort?", subject }).run()).toBe(
			"discussed",
		);
		expect(discussSaw.at(-1)).toEqual([
			"you: I'd store each number's complement in a Map.",
			"tutor: DISCUSSION reply 1",
			"you: why not sort?",
		]);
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

	it("`next` sends the next essay, and starts no run", async () => {
		const before = await db.select().from(runs);
		expect(await inbound({ body: "next" }).run()).toBe(
			`sent ${ESSAYS[0].slug}`,
		);
		expect(await db.select().from(runs)).toEqual(before);
		expect(sent.at(-1)?.subject).toBe(essaySubject(ESSAYS[0]));
	});

	it("carries on from the subject when the run is gone", async () => {
		// A reset deletes runs, but old emails still name the question.
		await db.delete(messages);
		await db.delete(emails);
		await db.delete(runs);
		const subject = "Re: PRS · Pairs [#zzzzzz]";
		expect(await inbound({ body: "why a Map?", subject }).run()).toBe(
			"discussed",
		);
		expect(discussSaw.at(-1)).toEqual(["you: why a Map?"]);
		const [run] = await db.select().from(runs);
		expect(run).toMatchObject({ questionId: "PRS", status: "active" });
		// Same subject, so the reply stays in the email thread.
		expect(sent.at(-1)?.subject).toBe(subject);
		// The next reply still has the dead token, and finds that run.
		expect(await inbound({ body: "and then?", subject }).run()).toBe(
			"discussed",
		);
		expect(await db.select().from(runs)).toHaveLength(1);
	});

	it("explains when it can't find the question", async () => {
		expect(
			await inbound({ body: "some thoughts", subject: "Re: hello" }).run(),
		).toBe("no run");
		expect(sent.at(-1)?.text).toContain(
			"couldn't tell which essay or question",
		);
	});
});

describe("clearing progress", () => {
	it("deletes the run in progress and what points at it, and keeps finished runs", async () => {
		const at = new Date();
		const [done] = await db
			.insert(runs)
			.values({
				questionId: "CTR",
				token: "clear-done",
				status: "done",
				score: 3,
				startedAt: at,
			})
			.returning();
		const { run } = await startRun({ db }, "CTR");
		for (const id of [done.id, run.id]) {
			await db.insert(attempts).values({
				runId: id,
				level: 1,
				answer: "x",
				score: 2,
				feedback: {
					score: 2,
					summary: "",
					works: [],
					issues: [],
					complexity: "",
					goingFurther: "",
				},
				source: "web",
				createdAt: at,
			});
			await db.insert(messages).values({
				runId: id,
				level: 1,
				role: "you",
				content: "hi",
				source: "web",
				createdAt: at,
			});
			await db.insert(emails).values({
				messageId: `<clear-${id}>`,
				runId: id,
				kind: "question",
				createdAt: at,
			});
		}

		expect(await clearActiveRun({ db }, "CTR")).toBe(true);
		const left = await db.select().from(runs).where(eq(runs.questionId, "CTR"));
		expect(left.map((r) => r.id)).toEqual([done.id]);
		for (const table of [attempts, messages, emails]) {
			const rows = await db.select().from(table);
			expect(rows.some((r) => r.runId === run.id)).toBe(false);
			expect(rows.some((r) => r.runId === done.id)).toBe(true);
		}
		// Nothing in progress now, so a second clear does nothing.
		expect(await clearActiveRun({ db }, "CTR")).toBe(false);
	});
});

describe("essay replies", () => {
	it("sends a question instead when the home page asks for questions", async () => {
		expect(await getDaily({ db })).toBe("essays");
		await setDaily({ db }, "questions");
		const r = await sendDaily({ db, env });
		await setDaily({ db }, "essays");
		expect(r).toMatchObject({ sent: true, questionId: expect.any(String) });
		expect(sent.at(-1)?.subject).toMatch(/\[#\w+\]$/);
		expect(sent.at(-1)?.text).toContain("## Questions for you");
	});

	it("sends the essays in order, with tomorrow's named", async () => {
		await db.delete(essayEmails);
		const first = await sendDaily({ db, env });
		expect(first).toEqual({ sent: true, essay: ESSAYS[0].slug });
		expect(sent.at(-1)?.subject).toBe(essaySubject(ESSAYS[0]));
		expect(sent.at(-1)?.text).toContain(ESSAYS[0].dek);
		expect(sent.at(-1)?.text).toContain(`Tomorrow: **${ESSAYS[1].title}**`);
		expect(await sendDaily({ db, env })).toEqual({
			sent: true,
			essay: ESSAYS[1].slug,
		});
	});

	it("sends only essays of the kind the home page asks for", async () => {
		await setFocus({ db }, "UI");
		const r = await sendDaily({ db, env });
		await setFocus({ db }, null);
		const firstUi = ESSAYS.find((e) => e.kind === "UI");
		expect(r).toEqual({ sent: true, essay: firstUi?.slug });
	});

	it("talks an essay through by In-Reply-To, and carries on in the thread", async () => {
		const [sentRow] = await db
			.select()
			.from(essayEmails)
			.where(eq(essayEmails.essaySlug, ESSAYS[0].slug));
		const r = await inbound({
			body: "Why not just use an object?\n\nOn Mon, coding wrote:\n> essay",
			inReplyTo: `<${sentRow.messageId}>`,
			subject: "Re: anything",
		}).run();
		expect(r).toBe("discussed essay");
		expect(sent.at(-1)).toMatchObject({ reply: true });
		expect(sent.at(-1)?.text).toContain(`ESSAY reply 1 on ${ESSAYS[0].slug}`);
		expect(sent.at(-1)?.text).toContain(
			`${env.APP_URL}/essays/${ESSAYS[0].slug}`,
		);

		// A reply to Claude's reply finds the essay by that message.
		const [discussion] = await db
			.select()
			.from(essayEmails)
			.where(eq(essayEmails.kind, "discussion"));
		expect(
			await inbound({
				body: "And for counting?",
				inReplyTo: `<${discussion.messageId}>`,
			}).run(),
		).toBe("discussed essay");
		expect(essaySaw.at(-1)).toEqual([
			"you: Why not just use an object?",
			`tutor: ESSAY reply 1 on ${ESSAYS[0].slug}`,
			"you: And for counting?",
		]);
	});

	it("finds the essay from the subject when the headers are gone", async () => {
		const subject = `Re: ${essaySubject(ESSAYS[1])}`;
		expect(await inbound({ body: "Loved this one.", subject }).run()).toBe(
			"discussed essay",
		);
		expect(essaySaw.at(-1)).toEqual(["you: Loved this one."]);
		expect(sent.at(-1)?.subject).toBe(subject);
		const stored = await db.select().from(essayMessages);
		expect(stored.filter((m) => m.essaySlug === ESSAYS[1].slug)).toHaveLength(
			2,
		);
	});

	it("points the old help commands to the site", async () => {
		const subject = `Re: ${essaySubject(ESSAYS[1])}`;
		expect(await inbound({ body: "hint", subject }).run()).toBe(
			"pointed to site (hint)",
		);
		expect(sent.at(-1)?.text).toContain(
			`${env.APP_URL}/essays/${ESSAYS[1].slug}`,
		);
	});
});
