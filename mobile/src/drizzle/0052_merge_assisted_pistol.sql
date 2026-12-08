-- Assisted pistol squat is a pistol squat holding a bar or door frame, which the "Used assistance"
-- set tag now records, so it merges into Pistol squat. Its sets keep that fact as the tag (added
-- before the move, so only they get it). Workouts, routine items, warm-up sets, goals and warm-up
-- picks move to the keeper and the duplicate is archived, as in 0051. The seed no longer lists it.
UPDATE `workout_set` SET `tags` = CASE WHEN `tags` = '[]' THEN '["assisted"]' ELSE substr(`tags`, 1, length(`tags`) - 1) || ',"assisted"]' END WHERE `tags` NOT LIKE '%"assisted%' AND (`exerciseId` = '2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7' OR (`exerciseId` IS NULL AND `workoutExerciseId` IN (SELECT `id` FROM `workout_exercise` WHERE `exerciseId` = '2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7')));--> statement-breakpoint
UPDATE `workout_exercise` SET `exerciseId` = 'd6d4e589-9336-41b7-824f-019bc6b389e3' WHERE `exerciseId` = '2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'd6d4e589-9336-41b7-824f-019bc6b389e3' WHERE `exerciseId` = '2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7';--> statement-breakpoint
UPDATE `workout_set` SET `exerciseId` = 'd6d4e589-9336-41b7-824f-019bc6b389e3' WHERE `exerciseId` = '2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7';--> statement-breakpoint
UPDATE `goal` SET `exerciseId` = 'd6d4e589-9336-41b7-824f-019bc6b389e3' WHERE `exerciseId` = '2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7';--> statement-breakpoint
UPDATE `exercise` SET `warmupExerciseId` = 'd6d4e589-9336-41b7-824f-019bc6b389e3' WHERE `warmupExerciseId` = '2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7';--> statement-breakpoint
UPDATE `exercise` SET `progressions` = REPLACE(`progressions`, '2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7', 'd6d4e589-9336-41b7-824f-019bc6b389e3') WHERE `progressions` LIKE '%2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7%' AND `id` <> 'd6d4e589-9336-41b7-824f-019bc6b389e3';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7';
