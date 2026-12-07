-- Achievement goals (spec 3.5): one step on an exercise; deleting sets archivedAt.
CREATE TABLE `goal` (
	`id` text PRIMARY KEY NOT NULL,
	`exerciseId` text NOT NULL,
	`metric` text NOT NULL,
	`value` real NOT NULL,
	`minReps` integer,
	`tier` text NOT NULL,
	`createdAt` text NOT NULL,
	`archivedAt` text
);
