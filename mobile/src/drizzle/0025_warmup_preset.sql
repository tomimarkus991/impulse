-- The ready-made Warm-up routine for phones that already have presets (a fresh install gets it in
-- app/_layout.tsx). Skipped when a Warm-up routine already exists. The rows match
-- src/workout/warmupRoutine.ts; a test checks that.
CREATE TEMP TABLE `_warmup` AS
  SELECT MAX(`id`) + 1 AS `id` FROM `preset`
  HAVING COUNT(*) > 0
    AND NOT EXISTS (
      SELECT 1 FROM `preset` WHERE lower(trim(`title`)) IN ('warm-up', 'warmup', 'warm up')
    );--> statement-breakpoint
INSERT INTO `preset` (`id`, `title`, `color`, `locked`, `pinned`, `position`, `archived`)
  SELECT `id`, 'Warm-up', '#0F766E', 0, 0, 0, 0 FROM `_warmup`;--> statement-breakpoint
INSERT INTO `template_item`
  (`id`, `presetId`, `exerciseId`, `position`, `section`, `supersetGroup`, `sets`, `targetMin`, `targetMax`, `restSec`, `note`, `loadKg`, `setLoadsKg`)
  SELECT lower(hex(randomblob(16))), w.`id`, r.`column1`, r.`column2`, 'warmup', NULL, 1, r.`column3`, r.`column3`, NULL, NULL, NULL, NULL
  FROM `_warmup` w, (VALUES
    ('f888b7fd-896a-4507-8cd0-af2029359894', 0, 60),
    ('cf5eb98b-f290-531b-b705-4f0198b78153', 1, 30),
    ('6b5e9cbe-b1fb-4b46-b959-c38307d63a37', 2, 30),
    ('76a13153-dfe7-48b8-bb00-1bf3ac232b40', 3, 30),
    ('69d8661b-9ba3-442e-bc31-ea51444fdb6c', 4, 10),
    ('a51af237-ef56-4aa7-8f58-c77de89491b4', 5, 10),
    ('d2553d20-2456-4a96-8503-b5e82518fad3', 6, 10),
    ('ebc1a362-6df5-4fc5-8938-16308224fc42', 7, 10),
    ('7ed9ac71-2141-4f74-b199-56e204046d61', 8, 8),
    ('75f01611-ec7d-576a-98c5-d8119ead2dec', 9, 60)
  ) r;--> statement-breakpoint
DROP TABLE `_warmup`;
