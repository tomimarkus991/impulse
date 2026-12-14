-- The readiness picked on coming back from a long pause; the start one stays in `readiness`
ALTER TABLE `workout` ADD `resumeReadiness` integer;--> statement-breakpoint
-- Warm-up rows added after a long pause: kept out of the finish page's routine suggestions
ALTER TABLE `workout_exercise` ADD `rewarm` integer DEFAULT false NOT NULL;
