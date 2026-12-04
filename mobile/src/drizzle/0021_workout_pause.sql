ALTER TABLE `workout` ADD `pausedAt` text;--> statement-breakpoint
ALTER TABLE `workout` ADD `pausedMs` integer DEFAULT 0 NOT NULL;