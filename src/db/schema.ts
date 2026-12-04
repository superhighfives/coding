import { sql } from "drizzle-orm";
import {
	index,
	integer,
	primaryKey,
	real,
	sqliteTable,
	text,
} from "drizzle-orm/sqlite-core";
import type { Skill } from "#/lib/questions-md";

/** One level of a question, as parsed from questions/questions.md. */
export interface Level {
	n: number;
	name: string;
	prompt: string;
	hints: string[];
	answer: string;
}

export type Difficulty = "Intro" | "Easy" | "Medium" | "Hard";
export type Kind = "Build" | "Classic" | "UI";

/** The bank. Seeded from questions/questions.md, upserted by id. */
export const questions = sqliteTable("questions", {
	id: text("id").primaryKey(), // "KVS"
	num: integer("num").notNull(), // place in questions.md, for ordering
	title: text("title").notNull(),
	topic: text("topic").notNull(),
	difficulty: text("difficulty").$type<Difficulty>().notNull(),
	kind: text("kind").$type<Kind>().notNull(),
	skills: text("skills", { mode: "json" })
		.$type<Skill[]>()
		.notNull()
		.default([]),
	intro: text("intro").notNull().default(""),
	levels: text("levels", { mode: "json" }).$type<Level[]>().notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp_ms" })
		.notNull()
		.default(sql`(unixepoch() * 1000)`),
});

export type RunStatus = "active" | "done";

/**
 * One go at a question, from level 1. A question that comes back later gets a
 * new run. `token` is the short code in email subjects that routes a reply here.
 */
export const runs = sqliteTable(
	"runs",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		questionId: text("question_id")
			.notNull()
			.references(() => questions.id),
		token: text("token").notNull().unique(),
		level: integer("level").notNull().default(1), // the level you're on
		status: text("status").$type<RunStatus>().notNull().default("active"),
		// Hints shown and model answers revealed, per level: { "1": 2 }, { "1": true }
		hintsShown: text("hints_shown", { mode: "json" })
			.$type<Record<string, number>>()
			.notNull()
			.default({}),
		answersShown: text("answers_shown", { mode: "json" })
			.$type<Record<string, boolean>>()
			.notNull()
			.default({}),
		// Training wheels used, per level: { "1": { primer: true, steps: 2 } }
		help: text("help", { mode: "json" })
			.$type<Record<string, HelpUse>>()
			.notNull()
			.default({}),
		// Average of the best score on every level, unreached levels counting 0.
		score: real("score"),
		startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
		finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
	},
	(t) => [index("runs_question_idx").on(t.questionId)],
);

/** Every answer you've submitted, by email or on the web, with its feedback. */
export const attempts = sqliteTable(
	"attempts",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		runId: integer("run_id")
			.notNull()
			.references(() => runs.id),
		level: integer("level").notNull(),
		answer: text("answer").notNull(),
		score: integer("score").notNull(),
		feedback: text("feedback", { mode: "json" }).$type<Feedback>().notNull(),
		source: text("source").$type<"email" | "web">().notNull(),
		// How much help was used before this attempt. Doesn't change the score,
		// but only "none" and "light" attempts count towards fading the help.
		help: text("help").$type<HelpLevel>().notNull().default("none"),
		createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
	},
	(t) => [index("attempts_run_idx").on(t.runId)],
);

/**
 * Training wheels for one level, written by Claude the first time they're
 * needed and kept, so every later look is instant and the same.
 */
export const guides = sqliteTable(
	"guides",
	{
		questionId: text("question_id")
			.notNull()
			.references(() => questions.id),
		level: integer("level").notNull(),
		primer: text("primer").notNull(),
		starter: text("starter").notNull(),
		steps: text("steps", { mode: "json" }).$type<GuideStep[]>().notNull(),
		createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
	},
	(t) => [primaryKey({ columns: [t.questionId, t.level] })],
);

/**
 * Preferences set on the site. One row, id 1, made by its migration.
 * `focus` is the kind of question the daily email sends, or null for any.
 */
export const settings = sqliteTable("settings", {
	id: integer("id").primaryKey(),
	focus: text("focus").$type<Kind>(),
});

/**
 * The lesson in a question's daily email, written by Claude the first time
 * the question goes out, and kept: an explanation of every idea the question
 * uses, then a few questions to answer by reply.
 */
export const lessons = sqliteTable("lessons", {
	questionId: text("question_id")
		.primaryKey()
		.references(() => questions.id),
	body: text("body").notNull(), // markdown
	questions: text("questions", { mode: "json" })
		.$type<LessonQuestion[]>()
		.notNull(),
	createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * The back-and-forth with the tutor, per run and level. Level 0 is the email
 * discussion of the question's lesson, which covers the whole question.
 */
export const messages = sqliteTable(
	"messages",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		runId: integer("run_id")
			.notNull()
			.references(() => runs.id),
		level: integer("level").notNull(),
		role: text("role").$type<"you" | "tutor">().notNull(),
		content: text("content").notNull(),
		source: text("source").$type<"email" | "web">().notNull(),
		createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
	},
	(t) => [index("messages_run_idx").on(t.runId)],
);

/** Outbound mail, so a reply's In-Reply-To finds its run. */
export const emails = sqliteTable(
	"emails",
	{
		messageId: text("message_id").primaryKey(),
		runId: integer("run_id")
			.notNull()
			.references(() => runs.id),
		kind: text("kind").notNull(),
		createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
	},
	(t) => [index("emails_run_idx").on(t.runId)],
);

export interface LessonQuestion {
	question: string;
	/** What a strong answer covers. For the reply only, never shown. */
	notes: string;
}

export interface GuideStep {
	title: string;
	task: string; // what to try or think about, before reading on
	reveal: string; // how to think about it, once you've tried
}

export interface HelpUse {
	primer?: boolean;
	starter?: boolean;
	steps?: number;
	chat?: number;
}

/** none: nothing. light: primer, starter or hints. heavy: walkthrough or tutor. */
export type HelpLevel = "none" | "light" | "heavy";

export interface Feedback {
	score: number;
	summary: string;
	works: string[];
	issues: string[];
	complexity: string;
	goingFurther: string;
}
