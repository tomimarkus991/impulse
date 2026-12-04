-- Near-duplicate dips merge into the calisthenics Dip, so its progress lives in one place.
-- Workouts and routine items move to Dip; the duplicate is archived (out of the picker; old data still finds it).
-- Dips - Chest Version → Dip
UPDATE `workout_exercise` SET `exerciseId` = '4fe5cf00-ac7e-4f09-9257-981be6ab5567' WHERE `exerciseId` = '44f4a373-d7ab-57b7-9551-5a5d6687a4bb';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '4fe5cf00-ac7e-4f09-9257-981be6ab5567' WHERE `exerciseId` = '44f4a373-d7ab-57b7-9551-5a5d6687a4bb';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '44f4a373-d7ab-57b7-9551-5a5d6687a4bb';--> statement-breakpoint
-- Dips - Triceps Version → Dip
UPDATE `workout_exercise` SET `exerciseId` = '4fe5cf00-ac7e-4f09-9257-981be6ab5567' WHERE `exerciseId` = '92bf3306-0081-5617-98dc-cb0c4277311c';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '4fe5cf00-ac7e-4f09-9257-981be6ab5567' WHERE `exerciseId` = '92bf3306-0081-5617-98dc-cb0c4277311c';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '92bf3306-0081-5617-98dc-cb0c4277311c';--> statement-breakpoint
-- Parallel Bar Dip → Dip
UPDATE `workout_exercise` SET `exerciseId` = '4fe5cf00-ac7e-4f09-9257-981be6ab5567' WHERE `exerciseId` = '1190fca6-1dc7-50c1-8bcb-b4d0c9b5932b';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '4fe5cf00-ac7e-4f09-9257-981be6ab5567' WHERE `exerciseId` = '1190fca6-1dc7-50c1-8bcb-b4d0c9b5932b';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '1190fca6-1dc7-50c1-8bcb-b4d0c9b5932b';
