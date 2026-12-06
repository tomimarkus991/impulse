-- Sick and injured days from before check-ins existed were only calendar events, so the progress
-- charts' red lines never saw them. Each becomes the outcome a check-in saves: a workout row on the
-- event with that status, no sets, and for an injury its name as the note. One per local day and
-- status; events with a workout and days that already have that outcome are left alone.
CREATE TEMP TABLE `calendar_outcome` AS
SELECT `id`, `presetId`, `start`, `status`, `note`, date(`start`, '+3 hours') AS `day` FROM (
  SELECT `id`, `presetId`, `start`,
    CASE lower(`title`)
      WHEN 'haige' THEN 'sick' WHEN '🤒 haige' THEN 'sick' WHEN 'sick' THEN 'sick'
      ELSE 'injured' END AS `status`,
    CASE lower(`title`)
      WHEN 'injury' THEN 'Injury'
      WHEN 'rotator cuff' THEN 'Rotator cuff injury'
      WHEN 'left shoulder pain (rotator cuff)' THEN 'Rotator cuff injury'
      WHEN 'parem õlg valus' THEN 'Right shoulder injury'
      WHEN 'traps injury' THEN 'Traps injury'
      WHEN 'armpit injury' THEN 'Armpit injury'
      WHEN 'right armpit injury' THEN 'Right armpit injury'
      WHEN 'right hand injury' THEN 'Right hand injury'
      WHEN 'alaselg sai haiget' THEN 'Lower back injury'
      WHEN 'kael vasakult valus pärast venitust' THEN 'Neck sore on the left after stretching'
      END AS `note`
  FROM `event`
  WHERE lower(`title`) IN ('haige', '🤒 haige', 'sick', 'injury', 'rotator cuff',
    'left shoulder pain (rotator cuff)', 'parem õlg valus', 'traps injury', 'armpit injury',
    'right armpit injury', 'right hand injury', 'alaselg sai haiget', 'kael vasakult valus pärast venitust')
    AND `id` NOT IN (SELECT `eventId` FROM `workout` WHERE `eventId` IS NOT NULL)
);--> statement-breakpoint
INSERT INTO `workout` (`id`, `eventId`, `presetId`, `status`, `startedAt`, `note`)
SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-'
    || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
  c.`id`, c.`presetId`, c.`status`, c.`start`, c.`note`
FROM `calendar_outcome` c
WHERE c.`id` = (SELECT min(o.`id`) FROM `calendar_outcome` o WHERE o.`day` = c.`day` AND o.`status` = c.`status`)
  AND NOT EXISTS (SELECT 1 FROM `workout` w
    WHERE w.`status` = c.`status` AND date(w.`startedAt`, '+3 hours') = c.`day`);--> statement-breakpoint
DROP TABLE `calendar_outcome`;
