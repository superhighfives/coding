import { and, asc, desc, eq } from "drizzle-orm";
import {
	attempts,
	type GuideStep,
	guides,
	type HelpUse,
	messages,
	questions,
	runs,
} from "#/db/schema";
import { skillCounts, type Tier, tierFor } from "./fading";
import type { Guide, GuideWriter } from "./guide";
import type { Question, Run, Store } from "./runs";
import type { Tutor } from "./tutor";

/**
 * Training wheels: the guide for a level (primer, starter, walkthrough), the
 * tutor conversation, and which tier of help a question gets up front.
 */

export interface LearnDeps extends Store {
	writeGuide: GuideWriter;
	tutor: Tutor;
}

/** The stored guide for a level, writing it first if this is the first time. */
export async function guideFor(
	d: Pick<LearnDeps, "db" | "now" | "writeGuide">,
	q: Question,
	level: number,
): Promise<Guide> {
	const found = await d.db.query.guides.findFirst({
		where: and(eq(guides.questionId, q.id), eq(guides.level, level)),
	});
	if (found) return found;
	const guide = await d.writeGuide({
		title: q.title,
		kind: q.kind,
		intro: q.intro,
		skills: q.skills,
		levels: q.levels,
		level,
	});
	await d.db
		.insert(guides)
		.values({
			questionId: q.id,
			level,
			...guide,
			createdAt: new Date(d.now?.() ?? Date.now()),
		})
		.onConflictDoNothing();
	return guide;
}

/** Records a kind of help used on the run's current level. */
export async function noteHelp(
	d: Store,
	run: Run,
	change: (use: HelpUse) => HelpUse,
): Promise<HelpUse> {
	const fresh = await d.db.query.runs.findFirst({ where: eq(runs.id, run.id) });
	const help = fresh?.help ?? run.help;
	const use = change({ ...help[run.level] });
	await d.db
		.update(runs)
		.set({ help: { ...help, [run.level]: use } })
		.where(eq(runs.id, run.id));
	return use;
}

/**
 * Opens the next walkthrough step. Returns the step just opened (with the
 * previous one, whose reveal you can now read), or null when there are none left.
 */
export async function nextStep(
	d: Pick<LearnDeps, "db" | "now" | "writeGuide">,
	run: Run,
	q: Question,
): Promise<{
	opened: number; // 1-based; total + 1 once you're past the last step
	total: number;
	step: GuideStep | null;
	previous: GuideStep | null;
}> {
	const guide = await guideFor(d, q, run.level);
	const total = guide.steps.length;
	const use = await noteHelp(d, run, (u) => ({
		...u,
		steps: Math.min((u.steps ?? 0) + 1, total + 1),
	}));
	const opened = use.steps ?? 1;
	return {
		opened,
		total,
		step: guide.steps[opened - 1] ?? null,
		previous: guide.steps[opened - 2] ?? null,
	};
}

/** Adds your message, asks the tutor, stores and returns its reply. */
export async function askTutor(
	d: LearnDeps,
	run: Run,
	q: Question,
	text: string,
	source: "email" | "web",
	draft?: string,
): Promise<string> {
	const at = () => new Date(d.now?.() ?? Date.now());
	await d.db.insert(messages).values({
		runId: run.id,
		level: run.level,
		role: "you",
		content: text,
		source,
		createdAt: at(),
	});
	const conversation = await d.db
		.select({ role: messages.role, content: messages.content })
		.from(messages)
		.where(and(eq(messages.runId, run.id), eq(messages.level, run.level)))
		.orderBy(asc(messages.id));
	const last = await d.db.query.attempts.findFirst({
		where: and(eq(attempts.runId, run.id), eq(attempts.level, run.level)),
		orderBy: desc(attempts.createdAt),
	});
	const stepsOpened = run.help[run.level]?.steps ?? 0;
	const guide = stepsOpened
		? await d.db.query.guides.findFirst({
				where: and(eq(guides.questionId, q.id), eq(guides.level, run.level)),
			})
		: undefined;
	const reply = await d.tutor({
		title: q.title,
		kind: q.kind,
		intro: q.intro,
		skills: q.skills,
		levels: q.levels,
		level: run.level,
		conversation,
		draft,
		lastAttempt: last
			? {
					answer: last.answer,
					score: last.score,
					summary: last.feedback.summary,
				}
			: undefined,
		stepsSeen: guide
			? guide.steps.slice(0, stepsOpened).map((s) => s.title)
			: [],
	});
	await d.db.insert(messages).values({
		runId: run.id,
		level: run.level,
		role: "tutor",
		content: reply,
		source,
		createdAt: at(),
	});
	await noteHelp(d, run, (u) => ({ ...u, chat: (u.chat ?? 0) + 1 }));
	return reply;
}

/** Solid scores per skill, across everything you've done. */
export async function currentSkillCounts(d: Store) {
	const rows = await d.db
		.select({
			skills: questions.skills,
			score: attempts.score,
			help: attempts.help,
		})
		.from(attempts)
		.innerJoin(runs, eq(attempts.runId, runs.id))
		.innerJoin(questions, eq(runs.questionId, questions.id));
	return skillCounts(rows);
}

/** How much help a question gets up front, right now. */
export async function tierForQuestion(d: Store, q: Question): Promise<Tier> {
	return tierFor(q.skills, await currentSkillCounts(d));
}

/**
 * The help that goes out with a level, by tier: primer and starter (full),
 * starter only (light) or nothing (off). Records what was given, so later
 * attempts are marked as helped. If the guide can't be written, the level
 * goes out without it rather than not at all.
 */
export async function upfrontHelp(
	d: Pick<LearnDeps, "db" | "now" | "writeGuide">,
	run: Run,
	q: Question,
	level: number,
): Promise<{ primer?: string; starter?: string } | undefined> {
	const tier = await tierForQuestion(d, q);
	if (tier === "off") return undefined;
	try {
		const guide = await guideFor(d, q, level);
		await noteHelp(d, { ...run, level }, (u) => ({
			...u,
			starter: true,
			primer: u.primer || tier === "full",
		}));
		return tier === "full"
			? { primer: guide.primer, starter: guide.starter }
			: { starter: guide.starter };
	} catch (err) {
		console.error("guide", q.id, level, err);
		return undefined;
	}
}
