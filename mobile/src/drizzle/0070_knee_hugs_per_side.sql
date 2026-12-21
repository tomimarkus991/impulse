-- Knee Hugs is done one leg at a time, so it becomes per-side. As in 0066, only a row still at
-- the old library value changes, so a value the user set themselves stays.
UPDATE `exercise` SET `perSide` = 1 WHERE `perSide` = 0 AND `id` IN (
  'bb281ddf-beb4-4cbb-b503-85c358752198'
);
