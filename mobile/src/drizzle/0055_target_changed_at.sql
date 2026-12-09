ALTER TABLE `template_item` ADD `targetChangedAt` text;--> statement-breakpoint
ALTER TABLE `template_item` ADD `targetHintSeenAt` text;--> statement-breakpoint
-- Stamps targetChangedAt whenever a write changes the target, unless the write sets it itself (Undo puts the old one back)
CREATE TRIGGER `template_item_target_changed` AFTER UPDATE OF `targetMin`, `targetMax` ON `template_item`
WHEN (OLD.`targetMin` IS NOT NEW.`targetMin` OR OLD.`targetMax` IS NOT NEW.`targetMax`)
  AND NEW.`targetChangedAt` IS OLD.`targetChangedAt`
BEGIN
  UPDATE `template_item` SET `targetChangedAt` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE `id` = NEW.`id`;
END;
