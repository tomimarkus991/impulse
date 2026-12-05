-- Where a workout's data comes from: app (logged live) or notion (imported from the old log).
-- Every workout started before 2 Dec 2026 00:00 Tallinn came from Notion; see workout/source.ts.
ALTER TABLE `workout` ADD `source` text DEFAULT 'app' NOT NULL;--> statement-breakpoint
UPDATE `workout` SET `source` = 'notion' WHERE `startedAt` < '2026-12-01T22:00:00.000Z';
