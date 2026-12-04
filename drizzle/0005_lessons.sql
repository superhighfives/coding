CREATE TABLE `lessons` (
	`question_id` text PRIMARY KEY NOT NULL,
	`body` text NOT NULL,
	`questions` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE no action
);
