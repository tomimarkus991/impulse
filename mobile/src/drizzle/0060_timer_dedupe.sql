-- The old timer app logged each block of a routine as its own run, so one routine on one day could
-- sit in the statistics several times. Keep the first run of each title on each day (UTC date) and
-- remove the rest, with their calendar events. Only timer sessions with no preset are touched.
CREATE TEMP TABLE `timer_dupe` AS
SELECT `id`, `eventId` FROM (
  SELECT `w`.`id` AS `id`, `w`.`eventId` AS `eventId`,
    ROW_NUMBER() OVER (PARTITION BY `e`.`title`, substr(`w`.`startedAt`, 1, 10) ORDER BY `w`.`startedAt`, `w`.`id`) AS `rn`
  FROM `workout` `w` JOIN `event` `e` ON `e`.`id` = `w`.`eventId`
  WHERE `w`.`source` = 'timer' AND `w`.`status` = 'finished' AND `e`.`presetId` IS NULL
) WHERE `rn` > 1;--> statement-breakpoint
DELETE FROM `workout` WHERE `id` IN (SELECT `id` FROM `timer_dupe`);--> statement-breakpoint
DELETE FROM `event` WHERE `id` IN (SELECT `eventId` FROM `timer_dupe` WHERE `eventId` IS NOT NULL) AND `presetId` IS NULL;--> statement-breakpoint
DROP TABLE `timer_dupe`;
