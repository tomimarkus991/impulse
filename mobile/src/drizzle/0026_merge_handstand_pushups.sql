-- Handstand Push-Ups (free-exercise-db) is the same movement as Freestanding HSPU, so it merges in:
-- workouts and routine items move to the keeper and the duplicate is archived (out of the picker;
-- old data still finds it). The seed no longer lists it, so fresh installs never get it.
UPDATE `workout_exercise` SET `exerciseId` = '3fc68072-c2bc-4c5c-9e94-df459df9ea79' WHERE `exerciseId` = 'f133b91c-1429-5981-b22b-8fa9295ac1b4';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '3fc68072-c2bc-4c5c-9e94-df459df9ea79' WHERE `exerciseId` = 'f133b91c-1429-5981-b22b-8fa9295ac1b4';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'f133b91c-1429-5981-b22b-8fa9295ac1b4';
