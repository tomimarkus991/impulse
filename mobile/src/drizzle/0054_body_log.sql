CREATE TABLE `body_log` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`kind` text NOT NULL,
	`cause` text,
	`note` text,
	`status` text NOT NULL,
	`lasted` text,
	`goneOn` text
);
--> statement-breakpoint
ALTER TABLE `pain` ADD `logId` text;