-- How many seconds − / + change a timed exercise's time by (5, 15, 30 or 60), picked in the set
-- editor. Null is 5 s.
ALTER TABLE `exercise` ADD `timeStepSec` integer;
