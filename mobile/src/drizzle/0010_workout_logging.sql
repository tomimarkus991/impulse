CREATE TABLE `equipment` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text DEFAULT 'band' NOT NULL,
	`name` text NOT NULL,
	`brand` text,
	`strength` text NOT NULL,
	`color` text NOT NULL,
	`image` text NOT NULL,
	`assistKg` real,
	`position` integer DEFAULT 0 NOT NULL,
	`archived` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `exercise` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`perSide` integer DEFAULT false NOT NULL,
	`loadStyle` text DEFAULT 'bodyweight' NOT NULL,
	`pattern` text NOT NULL,
	`areas` text DEFAULT '[]' NOT NULL,
	`archived` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `template_item` (
	`id` text PRIMARY KEY NOT NULL,
	`presetId` integer NOT NULL,
	`exerciseId` text NOT NULL,
	`position` integer NOT NULL,
	`section` text DEFAULT 'main' NOT NULL,
	`supersetGroup` text,
	`sets` integer NOT NULL,
	`targetMin` integer,
	`targetMax` integer,
	`restSec` integer,
	`note` text
);
--> statement-breakpoint
CREATE TABLE `workout_exercise` (
	`id` text PRIMARY KEY NOT NULL,
	`workoutId` text NOT NULL,
	`exerciseId` text NOT NULL,
	`position` integer NOT NULL,
	`section` text DEFAULT 'main' NOT NULL,
	`supersetGroup` text,
	`plannedSets` integer DEFAULT 0 NOT NULL,
	`targetMin` integer,
	`targetMax` integer,
	`restSec` integer,
	`status` text NOT NULL,
	`note` text
);
--> statement-breakpoint
CREATE TABLE `workout_set_segment` (
	`id` text PRIMARY KEY NOT NULL,
	`workoutSetId` text NOT NULL,
	`position` integer NOT NULL,
	`kind` text DEFAULT 'full' NOT NULL,
	`side` text DEFAULT 'both' NOT NULL,
	`reps` integer,
	`seconds` integer,
	`loadKg` real,
	`bands` text DEFAULT '[]' NOT NULL,
	`totalKg` real
);
--> statement-breakpoint
CREATE TABLE `workout_set` (
	`id` text PRIMARY KEY NOT NULL,
	`workoutExerciseId` text NOT NULL,
	`position` integer NOT NULL,
	`warmup` integer DEFAULT false NOT NULL,
	`completedAt` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `workout` (
	`id` text PRIMARY KEY NOT NULL,
	`eventId` integer,
	`presetId` integer,
	`status` text NOT NULL,
	`startedAt` text NOT NULL,
	`finishedAt` text,
	`bodyweightKg` real,
	`programLabel` text,
	`note` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `workout_eventId_unique` ON `workout` (`eventId`);--> statement-breakpoint
ALTER TABLE `event` ADD `presetId` integer;--> statement-breakpoint
ALTER TABLE `preset` ADD `archived` integer DEFAULT false NOT NULL;