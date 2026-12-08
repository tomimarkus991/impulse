-- Scapular depression is the same movement as Scapular pull-up (straight arms, shoulder blades
-- down, rise a few centimetres), so it merges in: workouts, routine items, warm-up sets, goals and
-- warm-up picks move to the keeper and the duplicate is archived (out of the picker; old data still
-- finds it). The seed no longer lists it, so fresh installs never get it.
UPDATE `workout_exercise` SET `exerciseId` = '69d8661b-9ba3-442e-bc31-ea51444fdb6c' WHERE `exerciseId` = '6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '69d8661b-9ba3-442e-bc31-ea51444fdb6c' WHERE `exerciseId` = '6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e';--> statement-breakpoint
UPDATE `workout_set` SET `exerciseId` = '69d8661b-9ba3-442e-bc31-ea51444fdb6c' WHERE `exerciseId` = '6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e';--> statement-breakpoint
UPDATE `goal` SET `exerciseId` = '69d8661b-9ba3-442e-bc31-ea51444fdb6c' WHERE `exerciseId` = '6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e';--> statement-breakpoint
UPDATE `exercise` SET `warmupExerciseId` = '69d8661b-9ba3-442e-bc31-ea51444fdb6c' WHERE `warmupExerciseId` = '6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e';--> statement-breakpoint
UPDATE `exercise` SET `progressions` = REPLACE(`progressions`, '6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e', '69d8661b-9ba3-442e-bc31-ea51444fdb6c') WHERE `progressions` LIKE '%6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e%';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e';--> statement-breakpoint
-- Band Pull Apart and Band external rotation work the back of the shoulders: a horizontal pull,
-- not an overhead press. Left alone where the user picked another pattern.
UPDATE `exercise` SET `pattern` = 'horizontal_pull' WHERE `id` IN ('5ae5daa0-fc72-521e-ab64-b7b6395f1714', '5ca6117c-7343-43a6-a651-d33326482dd4') AND `pattern` = 'vertical_push';
