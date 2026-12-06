-- Some Notion log lines had no count ("sets 12 | reps ?"), so the import made sets with no reps and
-- no seconds, which showed as false 0 rep / +2 kg points on the charts. They go for the three
-- exercises where that's noise; other exercises keep theirs (holds and physio work had no count).
CREATE TEMP TABLE `countless_set` AS
SELECT s.`id` FROM `workout_set` s
JOIN `workout_exercise` we ON we.`id` = s.`workoutExerciseId`
JOIN `workout` w ON w.`id` = we.`workoutId`
JOIN `exercise` x ON x.`id` = we.`exerciseId`
WHERE w.`source` = 'notion'
  AND x.`name` IN ('Straight-arm raise', 'Tuck front lever',
    'Kraba uksest. jalad harki, õlad all ning engaged. ning tõmba käega ukse lähedale ning lase aeglaselt alla')
  AND NOT EXISTS (SELECT 1 FROM `workout_set_segment` g
    WHERE g.`workoutSetId` = s.`id` AND (g.`reps` IS NOT NULL OR g.`seconds` IS NOT NULL));--> statement-breakpoint
DELETE FROM `workout_set_segment` WHERE `workoutSetId` IN (SELECT `id` FROM `countless_set`);--> statement-breakpoint
DELETE FROM `workout_set` WHERE `id` IN (SELECT `id` FROM `countless_set`);--> statement-breakpoint
DROP TABLE `countless_set`;
