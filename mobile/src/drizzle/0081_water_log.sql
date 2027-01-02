CREATE TABLE `water_log` (
	`id` text PRIMARY KEY NOT NULL,
	`at` text NOT NULL,
	`ml` integer NOT NULL,
	`source` text DEFAULT 'app' NOT NULL
);
