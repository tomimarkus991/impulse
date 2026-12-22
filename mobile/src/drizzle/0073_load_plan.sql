CREATE TABLE `load_plan_event` (
	`id` text PRIMARY KEY NOT NULL,
	`exerciseId` text NOT NULL,
	`planId` text,
	`date` text NOT NULL,
	`kind` text NOT NULL,
	`loadKg` real,
	`offer` text
);
--> statement-breakpoint
CREATE TABLE `load_plan` (
	`id` text PRIMARY KEY NOT NULL,
	`exerciseId` text NOT NULL,
	`loadKg` real NOT NULL,
	`targetKg` real NOT NULL,
	`stepKg` real NOT NULL,
	`weeksPerStep` integer NOT NULL,
	`loadSince` text NOT NULL,
	`createdAt` text NOT NULL,
	`archivedAt` text
);
