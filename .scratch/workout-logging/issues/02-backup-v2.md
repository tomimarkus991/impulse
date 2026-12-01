# 02: Backups and sync carry workout data

**What to build:** A backup or upload now contains exercises, equipment, templates and workouts; old v1 backups still restore; the seed exercise library appears on first launch and after a v1 restore.

**Blocked by:** 01

**Status:** ready-for-agent

**Source:** plan 1 (`docs/superpowers/plans/2026-12-02-workout-logging-1-data.md`), Tasks 3–4. Follow it step by step.

- [ ] v1 and v2 backups parse; invalid rows are rejected with tests
- [ ] Restore clears the rest timer and re-seeds after a v1 restore
- [ ] 84 seed exercises present on a fresh install
