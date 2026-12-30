-- The rest of the Notion log's "2B2x" bands (0076 fixed Advanced tuck front lever): Reverse
-- deadlift, Elevated Australian pull-up and Reverse plank. Doubled was how the bands were always
-- used, so 2 wraps counted twice the help; they go to 1. The log's one "1B1x 2B1x" Reverse deadlift
-- session was imported as 1 wrap already and stays.
UPDATE `workout_set_segment` SET `bands` = replace(`bands`, '"wraps":2', '"wraps":1')
WHERE `bands` LIKE '%"wraps":2%' AND `workoutSetId` IN (
  SELECT s.`id` FROM `workout_set` s
  JOIN `workout_exercise` we ON we.`id` = s.`workoutExerciseId`
  JOIN `workout` w ON w.`id` = we.`workoutId`
  WHERE w.`source` = 'notion'
);
