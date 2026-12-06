-- Push, Pull and Legs days from the calendar Impulse began as (Dec 2024 until the Notion log starts,
-- June 2025) were only events, so the calendar didn't show them as done. Each becomes a finished
-- workout with no sets (source 'calendar'), like the older calendar history in 0041. Days that were
-- sick or injured (an outcome or a "haige"/injury event that day) stay as they are. Only a database
-- with Notion workouts (Tomi's).
INSERT INTO `workout` (`id`, `eventId`, `presetId`, `status`, `startedAt`, `finishedAt`, `note`, `source`)
SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-'
    || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
  e.`id`, e.`presetId`, 'finished', e.`start`, NULL, NULL, 'calendar'
FROM `event` e
WHERE lower(e.`title`) IN ('push', 'pull', 'legs')
  AND e.`start` >= '2024-11-30T22:00:00.000Z'
  AND e.`start` < (SELECT min(`startedAt`) FROM `workout` WHERE `source` = 'notion')
  AND e.`id` NOT IN (SELECT `eventId` FROM `workout` WHERE `eventId` IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM `workout` w
    WHERE w.`status` IN ('sick', 'injured', 'cancelled')
      AND date(w.`startedAt`, '+2 hours') = date(e.`start`, '+2 hours'))
  AND NOT EXISTS (SELECT 1 FROM `event` o
    WHERE date(o.`start`, '+2 hours') = date(e.`start`, '+2 hours')
      AND (lower(o.`title`) IN ('haige', '🤒 haige', 'sick', 'injury', 'rotator cuff')
        OR lower(o.`title`) LIKE '%valu%' OR lower(o.`title`) LIKE '%pain%'));
