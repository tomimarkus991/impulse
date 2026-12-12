-- "käed lühike" in the old timer app was a set of wrist and forearm routines with no strength sets
-- behind it, so its timer history is removed from the statistics. Its timer sessions are the
-- workouts with source 'timer' on an event with that title; the events go with them. "full" stays,
-- and counts as half a set of mobility in the weekly volume (see workout/progress/timerCredits).
CREATE TEMP TABLE `timer_gone` AS SELECT `id`, `eventId` FROM `workout` WHERE `source` = 'timer' AND `eventId` IN (SELECT `id` FROM `event` WHERE `title` = 'käed lühike');--> statement-breakpoint
DELETE FROM `workout` WHERE `id` IN (SELECT `id` FROM `timer_gone`);--> statement-breakpoint
DELETE FROM `event` WHERE `id` IN (SELECT `eventId` FROM `timer_gone` WHERE `eventId` IS NOT NULL);--> statement-breakpoint
DROP TABLE `timer_gone`;
