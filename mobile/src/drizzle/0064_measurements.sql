CREATE TABLE `measurement_session` (
	`id` text PRIMARY KEY NOT NULL,
	`at` text NOT NULL,
	`pumped` integer DEFAULT false NOT NULL,
	`hoursSinceWorkout` real,
	`note` text
);
--> statement-breakpoint
CREATE TABLE `measurement` (
	`id` text PRIMARY KEY NOT NULL,
	`sessionId` text NOT NULL,
	`site` text NOT NULL,
	`side` text NOT NULL,
	`cm` real NOT NULL,
	`cm2` real
);
--> statement-breakpoint
CREATE UNIQUE INDEX `measurement_session_site_side` ON `measurement` (`sessionId`,`site`,`side`);--> statement-breakpoint
CREATE TABLE `weigh_in` (
	`id` text PRIMARY KEY NOT NULL,
	`at` text NOT NULL,
	`kg` real NOT NULL,
	`source` text NOT NULL,
	`measurementSessionId` text
);
