CREATE TABLE `food_log` (
	`id` text PRIMARY KEY NOT NULL,
	`at` text NOT NULL,
	`meal` text NOT NULL,
	`description` text NOT NULL,
	`kcal` real NOT NULL,
	`protein` real NOT NULL,
	`carbs` real NOT NULL,
	`fat` real NOT NULL,
	`source` text NOT NULL
);
