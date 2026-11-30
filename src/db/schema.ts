import { sql } from "drizzle-orm";
import {
	index,
	integer,
	real,
	sqliteTable,
	text,
} from "drizzle-orm/sqlite-core";

/** One level of a question, as parsed from questions/questions.md. */
export interface Level {
	n: number;
	name: string;
	prompt: string;
	hints: string[];
	answer: string;
}

export type Difficulty = "Easy" | "Medium" | "Hard";
export type Kind = "Build" | "Classic";

/** The bank. Seeded from questions/questions.md, upserted by id. */
export const questions = sqliteTable("questions", {
	id: text("id").primaryKey(), // "Q07"
	num: integer("num").notNull(), // 7, for ordering
	title: text("title").notNull(),
	topic: text("topic").notNull(),
	difficulty: text("difficulty").$type<Difficulty>().notNull(),
	kind: text("kind").$type<Kind>().notNull(),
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
		createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
	},
	(t) => [index("attempts_run_idx").on(t.runId)],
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

export interface Feedback {
	score: number;
	summary: string;
	works: string[];
	issues: string[];
	complexity: string;
	goingFurther: string;
}
