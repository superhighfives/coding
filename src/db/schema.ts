import {
	index,
	integer,
	real,
	sqliteTable,
	text,
} from "drizzle-orm/sqlite-core";
import type { Kind } from "#/lib/questions-md";

export type RunStatus = "active" | "done";

/**
 * One go at a question, from level 1. A question that comes back later gets a
 * new run. `token` is the short code in email subjects that routes a reply here.
 */
export const runs = sqliteTable(
	"runs",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		// A question's id in questions/questions.md. Not a foreign key: the bank
		// is built into the Worker, and a removed question's runs stay.
		questionId: text("question_id").notNull(),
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
 * Preferences set on the site. One row, id 1, made by its migration.
 * `focus` is the kind of question the daily email sends, or null for any.
 */
export const settings = sqliteTable("settings", {
	id: integer("id").primaryKey(),
	/** What the daily email sends: an essay, or a question of kind `focus`. */
	daily: text("daily")
		.$type<"essays" | "questions">()
		.notNull()
		.default("essays"),
	focus: text("focus").$type<Kind>(),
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

/**
 * Essay mail: each essay sent (`kind` "essay"), and each reply in its thread.
 * The essay rows tell the daily email what's next. `messageId` lets a reply's
 * In-Reply-To find its essay; it's null when the send didn't return one.
 */
export const essayEmails = sqliteTable(
	"essay_emails",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		// An essay's slug in essays/. Not a foreign key: essays are built in.
		essaySlug: text("essay_slug").notNull(),
		messageId: text("message_id").unique(),
		kind: text("kind").notNull(),
		createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
	},
	(t) => [index("essay_emails_essay_idx").on(t.essaySlug)],
);

/** Talking an essay through by email. One conversation per essay, every time it's sent. */
export const essayMessages = sqliteTable(
	"essay_messages",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		essaySlug: text("essay_slug").notNull(),
		role: text("role").$type<"you" | "tutor">().notNull(),
		content: text("content").notNull(),
		createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
	},
	(t) => [index("essay_messages_essay_idx").on(t.essaySlug)],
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
