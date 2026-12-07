-- Reverse wrist curl is done with a dumbbell, but the Notion import made it bodyweight style, so
-- the app saved +10 kg as 88 (bodyweight + 10). It becomes weighted (external): each set's total is
-- the held kg, and sets without kg (the Notion ones) have none. Only while it is still bodyweight
-- style, so a later change by hand stays.
UPDATE `workout_set_segment` SET `totalKg` = `loadKg`
WHERE `workoutSetId` IN (
  SELECT s.`id` FROM `workout_set` s
  JOIN `workout_exercise` we ON we.`id` = s.`workoutExerciseId`
  WHERE we.`exerciseId` = 'b0e7fcd4-0189-5486-b1e0-53c4787b2759'
)
AND EXISTS (SELECT 1 FROM `exercise` WHERE `id` = 'b0e7fcd4-0189-5486-b1e0-53c4787b2759' AND `loadStyle` = 'bodyweight');--> statement-breakpoint
UPDATE `exercise` SET `loadStyle` = 'external'
WHERE `id` = 'b0e7fcd4-0189-5486-b1e0-53c4787b2759' AND `loadStyle` = 'bodyweight';
