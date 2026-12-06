-- The broken left index finger: 12 Sep 2025, back training on 18 Oct ("12.09 broken hand" in the
-- workout log). One injured outcome whose finishedAt is the last day off (17 Oct, Tallinn), so the
-- progress charts shade the whole time off. An injured outcome already on 12 Sep gets the name and
-- end date; otherwise an event and outcome are added. Only a database with Notion workouts (Tomi's).
UPDATE `workout` SET `note` = 'Broken left index finger', `finishedAt` = '2025-10-17T20:59:59.000Z'
WHERE `status` = 'injured' AND date(`startedAt`, '+3 hours') = '2025-09-12';--> statement-breakpoint
INSERT INTO `event` (`color`, `locked`, `start`, `end`, `title`, `presetId`)
SELECT '#b91c1c', 0, '2025-09-12T06:00:00.000Z', '2025-09-12T07:00:00.000Z', 'Broken index finger', NULL
WHERE EXISTS (SELECT 1 FROM `workout` WHERE `source` = 'notion')
  AND NOT EXISTS (SELECT 1 FROM `workout` WHERE `status` = 'injured' AND date(`startedAt`, '+3 hours') = '2025-09-12');--> statement-breakpoint
INSERT INTO `workout` (`id`, `eventId`, `presetId`, `status`, `startedAt`, `finishedAt`, `note`)
SELECT 'fefcfcac-a32d-4c5d-a5a9-14cb5fa97170', e.`id`, NULL, 'injured', e.`start`, '2025-10-17T20:59:59.000Z', 'Broken left index finger'
FROM `event` e
WHERE e.`title` = 'Broken index finger' AND e.`start` = '2025-09-12T06:00:00.000Z'
  AND e.`id` NOT IN (SELECT `eventId` FROM `workout` WHERE `eventId` IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM `workout` WHERE `id` = 'fefcfcac-a32d-4c5d-a5a9-14cb5fa97170');
