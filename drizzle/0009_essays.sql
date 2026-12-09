CREATE TABLE `essay_emails` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`essay_slug` text NOT NULL,
	`message_id` text,
	`kind` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `essay_emails_message_id_unique` ON `essay_emails` (`message_id`);--> statement-breakpoint
CREATE INDEX `essay_emails_essay_idx` ON `essay_emails` (`essay_slug`);--> statement-breakpoint
CREATE TABLE `essay_messages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`essay_slug` text NOT NULL,
	`role` text NOT NULL,
	`content` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `essay_messages_essay_idx` ON `essay_messages` (`essay_slug`);