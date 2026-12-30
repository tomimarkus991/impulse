-- The Notion log import read a bare hold time ("20 25 17 10") as reps, so imported sets of timed
-- exercises (Advanced tuck front lever, Bent-arm hold, Reverse plank...) had reps and no seconds,
-- and their time charts and PRs left them out. The number moves to seconds. Arm Circles and the
-- three finger drills stay: their log numbers are counts ("straight arm circles | 3 | 12 | 4kg").
UPDATE `workout_set_segment` SET `seconds` = `reps`, `reps` = NULL
WHERE `seconds` IS NULL AND `reps` IS NOT NULL AND `workoutSetId` IN (
  SELECT s.`id` FROM `workout_set` s
  JOIN `workout_exercise` we ON we.`id` = s.`workoutExerciseId`
  JOIN `workout` w ON w.`id` = we.`workoutId`
  JOIN `exercise` x ON x.`id` = we.`exerciseId`
  WHERE w.`source` = 'notion' AND x.`kind` = 'time' AND x.`id` NOT IN (
    'cf5eb98b-f290-531b-b705-4f0198b78153',
    '962389f1-2cc6-5ad9-87ae-064cb64c5b94',
    '2cbbad98-914c-5988-ad6b-47814429a99b',
    'a647d84a-830d-5ba1-982d-332d95d39799'
  )
);--> statement-breakpoint
-- Sets logged in the app copied the last imported session's reps ("reps 13 13 16") next to the
-- seconds actually held. A timed set's editor never shows reps, so the stray 13 stayed, made the
-- list read "Best 13 reps" and got copied into every next set. It goes.
UPDATE `workout_set_segment` SET `reps` = NULL
WHERE `seconds` IS NOT NULL AND `reps` IS NOT NULL AND `workoutSetId` IN (
  SELECT s.`id` FROM `workout_set` s
  JOIN `workout_exercise` we ON we.`id` = s.`workoutExerciseId`
  JOIN `workout` w ON w.`id` = we.`workoutId`
  JOIN `exercise` x ON x.`id` = we.`exerciseId`
  WHERE w.`source` = 'app' AND x.`kind` = 'time' AND x.`id` NOT IN (
    'cf5eb98b-f290-531b-b705-4f0198b78153',
    '962389f1-2cc6-5ad9-87ae-064cb64c5b94',
    '2cbbad98-914c-5988-ad6b-47814429a99b',
    'a647d84a-830d-5ba1-982d-332d95d39799'
  )
);
