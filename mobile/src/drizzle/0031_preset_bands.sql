-- Bands planned in a routine, copied to the workout like its kg; see workout/setBands.ts.
ALTER TABLE `template_item` ADD `bands` text;--> statement-breakpoint
ALTER TABLE `workout_exercise` ADD `targetBands` text;