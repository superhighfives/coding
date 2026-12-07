-- The bank is built into the Worker from questions/questions.md, so runs no
-- longer reference a questions table. SQLite can't drop a foreign key, so runs
-- is rebuilt without it. D1 always enforces foreign keys, and attempts,
-- messages and emails reference runs, so their checks wait for the end of the
-- migration, when runs exists again with the same ids.
PRAGMA defer_foreign_keys = on;--> statement-breakpoint
CREATE TABLE `__new_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question_id` text NOT NULL,
	`token` text NOT NULL,
	`level` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`hints_shown` text DEFAULT '{}' NOT NULL,
	`answers_shown` text DEFAULT '{}' NOT NULL,
	`help` text DEFAULT '{}' NOT NULL,
	`score` real,
	`started_at` integer NOT NULL,
	`finished_at` integer
);
--> statement-breakpoint
INSERT INTO `__new_runs`("id", "question_id", "token", "level", "status", "hints_shown", "answers_shown", "help", "score", "started_at", "finished_at") SELECT "id", "question_id", "token", "level", "status", "hints_shown", "answers_shown", "help", "score", "started_at", "finished_at" FROM `runs`;--> statement-breakpoint
DROP TABLE `runs`;--> statement-breakpoint
ALTER TABLE `__new_runs` RENAME TO `runs`;--> statement-breakpoint
CREATE UNIQUE INDEX `runs_token_unique` ON `runs` (`token`);--> statement-breakpoint
CREATE INDEX `runs_question_idx` ON `runs` (`question_id`);--> statement-breakpoint
DROP TABLE `questions`;--> statement-breakpoint
PRAGMA defer_foreign_keys = off;
