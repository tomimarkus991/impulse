-- Exercise groups (spec 20): a group owns its rows, and each routine that has it holds a synced
-- copy, tied by template_item.groupId and groupItemId. See db/exerciseGroups.
CREATE TABLE `exercise_group` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`section` text DEFAULT 'accessory' NOT NULL,
	`createdAt` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `exercise_group_item` (
	`id` text PRIMARY KEY NOT NULL,
	`groupId` text NOT NULL,
	`exerciseId` text NOT NULL,
	`position` integer NOT NULL,
	`sets` integer NOT NULL,
	`targetMin` integer,
	`targetMax` integer,
	`restSec` integer,
	`note` text,
	`supersetGroup` text,
	`timed` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE `template_item` ADD `groupId` text;--> statement-breakpoint
ALTER TABLE `template_item` ADD `groupItemId` text;
