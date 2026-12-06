-- The dev data generator (src/db/generateData.ts) was once run for January 2025 and left hundreds of
-- made-up events in the calendar. They match its fingerprint: one of its title + colour pairs, a start
-- between 06:00 and 20:30 local time on the hour or half hour, and no workout. Real events that month
-- are day events starting at local midnight, so they stay. January in Tallinn is UTC+2 all month.
DELETE FROM `event`
WHERE datetime(`start`, '+2 hours') >= '2025-01-01 00:00:00'
  AND datetime(`start`, '+2 hours') < '2025-02-01 00:00:00'
  AND CAST(strftime('%H', `start`, '+2 hours') AS integer) BETWEEN 6 AND 20
  AND strftime('%M:%S', `start`) IN ('00:00', '30:00')
  AND (`title`, `color`) IN (VALUES ('Push', '#1e3a8a'), ('Pull', '#d6470e'), ('Legs', '#4c1d95'),
    ('Rest', '#14532d'), ('Forearms', '#881337'), ('Handstand', '#eab308'), ('Parem õlg valus', '#b91c1c'))
  AND `id` NOT IN (SELECT `eventId` FROM `workout` WHERE `eventId` IS NOT NULL);
