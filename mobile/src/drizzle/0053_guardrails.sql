CREATE TABLE `guardrail_action` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`kind` text NOT NULL,
	`fix` text,
	`level` real NOT NULL,
	`createdAt` text NOT NULL,
	`until` text,
	`appliedWorkoutId` text,
	`undoneAt` text
);
--> statement-breakpoint
ALTER TABLE `workout_exercise` ADD `guardrail` text;