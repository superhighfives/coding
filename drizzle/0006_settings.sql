CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`focus` text
);
--> statement-breakpoint
-- Starts on UI tickets, for the UI mock-up interview.
INSERT INTO `settings` (`id`, `focus`) VALUES (1, 'UI');
