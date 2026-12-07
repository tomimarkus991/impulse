-- A superset needs two exercises, but removing one left its partner holding the letter alone (a
-- "superset" of one). Clears every letter only one routine row or workout exercise holds; the app
-- now does the same after each removal (db/supersets.ts).
UPDATE `template_item` SET `supersetGroup` = NULL
WHERE `supersetGroup` IS NOT NULL AND (SELECT COUNT(*) FROM `template_item` t
  WHERE t.`presetId` = `template_item`.`presetId` AND t.`supersetGroup` = `template_item`.`supersetGroup`) = 1;--> statement-breakpoint
UPDATE `workout_exercise` SET `supersetGroup` = NULL
WHERE `supersetGroup` IS NOT NULL AND (SELECT COUNT(*) FROM `workout_exercise` w
  WHERE w.`workoutId` = `workout_exercise`.`workoutId` AND w.`supersetGroup` = `workout_exercise`.`supersetGroup`) = 1;
