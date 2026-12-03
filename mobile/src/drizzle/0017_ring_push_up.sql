-- The library's Suspended Push-Up is now Ring push-up (same exercise, Gornation's details).
-- Only renames it where the user hasn't given it a name of their own.
UPDATE `exercise` SET `name` = 'Ring push-up' WHERE `id` = '9e15b5e2-d82c-5558-a292-6384c0a2bff8' AND `name` = 'Suspended Push-Up';
