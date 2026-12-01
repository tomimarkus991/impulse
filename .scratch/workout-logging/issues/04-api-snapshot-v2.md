# 04: API stores the v2 snapshot body

**What to build:** The server accepts v1 and v2 snapshots up to 20 MB and returns exactly what was uploaded; accounts without a snapshot row still get their v1 data.

**Blocked by:** None (can start immediately)

**Status:** done

**Source:** plan 1 (`docs/superpowers/plans/2026-12-02-workout-logging-1-data.md`), Task 6. Follow it step by step.

- [x] All API tests pass (`./mvnw test` in api/)
- [x] Version 3 and missing v2 lists rejected with 400
- [x] DataSeeder compiles and runs in dev
