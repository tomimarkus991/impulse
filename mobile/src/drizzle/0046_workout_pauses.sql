-- Each pause's start and end, so section times take paused time out of the gap it fell in.
-- Older workouts keep only their total (pausedMs); section times spread that over the longest gaps.
ALTER TABLE `workout` ADD `pauses` text DEFAULT '[]' NOT NULL;
