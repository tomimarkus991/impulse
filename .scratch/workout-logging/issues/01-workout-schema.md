# 01: Workout tables and load totals

**What to build:** The phone database gains every workout table, events remember their preset, and presets can be archived. Old data migrates untouched, and the total-load rule (bodyweight + added load) exists and is tested.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Source:** plan 1 (`docs/superpowers/plans/2026-12-02-workout-logging-1-data.md`), Tasks 1–2. Follow it step by step.

- [ ] Migration generated and applies on an existing install with no data loss
- [ ] Existing backup/preset/digest tests updated and passing
- [ ] totalKg tests pass
- [ ] `npx tsc --noEmit` clean
