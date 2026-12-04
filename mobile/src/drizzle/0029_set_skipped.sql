-- A set skipped this once (one round of a superset, or one set of an exercise): it holds its row so
-- later sets keep their places, but has no segments and counts as neither done nor planned.
ALTER TABLE `workout_set` ADD `skipped` integer DEFAULT false NOT NULL;
