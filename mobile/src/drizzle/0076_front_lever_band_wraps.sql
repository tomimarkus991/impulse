-- Advanced tuck front lever's Notion log wrote its band as "2B2x" (band 2, doubled). Doubled is how
-- that band is always used on it, not twice the help, so the import's 2 wraps counted double the
-- assistance and made band PRs and comparisons wrong. Every set of it goes to 1 wrap.
UPDATE `workout_set_segment` SET `bands` = replace(`bands`, '"wraps":2', '"wraps":1')
WHERE `bands` LIKE '%"wraps":2%' AND `workoutSetId` IN (
  SELECT s.`id` FROM `workout_set` s
  JOIN `workout_exercise` we ON we.`id` = s.`workoutExerciseId`
  WHERE we.`exerciseId` = '83afbb99-5c62-473f-bb37-62e1f32b382a'
);
