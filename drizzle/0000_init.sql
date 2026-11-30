CREATE TABLE `attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` integer NOT NULL,
	`level` integer NOT NULL,
	`answer` text NOT NULL,
	`score` integer NOT NULL,
	`feedback` text NOT NULL,
	`source` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `attempts_run_idx` ON `attempts` (`run_id`);--> statement-breakpoint
CREATE TABLE `emails` (
	`message_id` text PRIMARY KEY NOT NULL,
	`run_id` integer NOT NULL,
	`kind` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `emails_run_idx` ON `emails` (`run_id`);--> statement-breakpoint
CREATE TABLE `questions` (
	`id` text PRIMARY KEY NOT NULL,
	`num` integer NOT NULL,
	`title` text NOT NULL,
	`topic` text NOT NULL,
	`difficulty` text NOT NULL,
	`kind` text NOT NULL,
	`intro` text DEFAULT '' NOT NULL,
	`levels` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question_id` text NOT NULL,
	`token` text NOT NULL,
	`level` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`hints_shown` text DEFAULT '{}' NOT NULL,
	`answers_shown` text DEFAULT '{}' NOT NULL,
	`score` real,
	`started_at` integer NOT NULL,
	`finished_at` integer,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `runs_token_unique` ON `runs` (`token`);--> statement-breakpoint
CREATE INDEX `runs_question_idx` ON `runs` (`question_id`);