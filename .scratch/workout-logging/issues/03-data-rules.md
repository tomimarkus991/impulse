# 03: Data integrity rules for presets, equipment, exercises, templates

**What to build:** Deleting a preset with history archives it instead; events keep their preset id; equipment, exercises and template items can be created, edited and removed with the archive-if-used rule.

**Blocked by:** 01

**Status:** ready-for-agent

**Source:** plan 1 (`docs/superpowers/plans/2026-12-02-workout-logging-1-data.md`), Task 5. Follow it step by step.

- [ ] visiblePresets tests pass
- [ ] Deleting an event goes through deleteEvent
- [ ] Archived presets hidden from the add sheet but still loaded
