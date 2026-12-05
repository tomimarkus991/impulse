-- Check-ins: RPE and readiness on a workout, and pain spots with a score; see workout/pain.ts.
CREATE TABLE `pain` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`kind` text NOT NULL,
	`part` text NOT NULL,
	`side` text,
	`score` integer NOT NULL,
	`setId` text,
	`workoutId` text,
	`note` text
);
--> statement-breakpoint
ALTER TABLE `workout` ADD `rpe` integer;--> statement-breakpoint
ALTER TABLE `workout` ADD `readiness` integer;