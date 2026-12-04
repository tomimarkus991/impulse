ALTER TABLE `workout_set_segment` ADD `distanceM` integer;--> statement-breakpoint
ALTER TABLE `workout_set_segment` ADD `avgHr` integer;--> statement-breakpoint
-- Running and cycling are logged as km, time and heart rate
UPDATE `exercise` SET `kind` = 'distance' WHERE `id` IN ('91205755-c5c2-43a9-ba70-1cdad4168037', '6fc0ea80-8532-5429-9a7a-cb5ce08aaee1', '5c548990-2674-538a-bdc2-1208069571f8');
