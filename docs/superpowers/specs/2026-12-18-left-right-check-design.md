# Left and Right Side Check Design

**Date:** 2026-12-18
**Roadmap:** spec 19 (`2026-12-02-roadmap.md`)
**Status:** Designed with the user, not built

## Goal

Many library exercises are done one side at a time but aren't marked `perSide`, so a set can't hold a left and a right count. Some marked ones may be wrong the other way. Check the whole library once, fix the flag, and get the fix onto phones that already have the exercises.

On 2026-12-18 the library has 1,187 exercises, 236 of them `perSide: true` (`mobile/src/db/seed/exercises.json`).

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Direction | Check both ways: missing `perSide` and wrongly set `perSide` | User picked both ways |
| Rule | Per-side means all reps on one side, then all on the other (Single-leg squat, Side plank). Alternating moves, where the sides switch within one set (Alternating lunge, Alternating dumbbell curl), are **not** per-side | One set covers both sides, so one number is logged |
| Review | A reviewer agent checks every flag. No hand review by the user | User: "a review agent checks them" |
| Delivery | A migration changes existing phones, but only rows still at the old library value | User picked migration; a value the user set themselves is never overwritten |

## 1. The pass

- Haiku agents (`model: haiku`) run in parallel on groups of about 60 exercises. Each agent gets the rule above and, per exercise: id, name, `kind`, `equipment`, current `perSide` and `instructions`.
- Each answer is `{ id, perSide, reason }`, with a one-line reason. Only answers that differ from the current value are kept as **flags**.

## 2. The review

- A reviewer agent on Sonnet gets every flag with the same exercise fields and the rule. For each flag it answers agree or disagree, with a reason.
- A flag it disagrees with is dropped, and the exercise keeps its current value.
- The kept changes go to `docs/left-right-check.md`: two tables (**Now per-side** and **No longer per-side**) with name, reason and the reviewer's note. This is the record of what changed and why.

## 3. Applying it

- `exercises.json` gets the new values, so new installs are right. The file keeps its format (`json.dumps(seed, indent=2, ensure_ascii=False) + "\n"`). Ids and `batch` don't change.
- A hand-written Drizzle migration (`mobile/src/drizzle/`, the next free number; `0065_measure_history.sql` is the newest today), with its `migrations.js` and `meta/_journal.json` entries like 0065's. It has one statement per direction:
  - `` UPDATE `exercise` SET `perSide` = 1 WHERE `perSide` = 0 AND `id` IN (…) ``
  - `` UPDATE `exercise` SET `perSide` = 0 WHERE `perSide` = 1 AND `id` IN (…) ``
  
  The `perSide = <old value>` guard leaves alone any exercise the user already changed. A library exercise the user deleted has no row, so nothing happens to it.
- A .sql migration can't call `markDataChanged` (`mobile/src/sync/upload.ts:13`). A one-off JS step after migrations, next to `seedExercises` and gated by a kv-store flag, calls it once, so the next snapshot upload carries the new flags.

## Out of scope

- Logged sets. Past sets keep `side = "both"`, and nothing is split after the fact.
- UI. The exercise editor's per-side toggle already exists.
- Other library fields.

## Testing

- A migration test (pattern and `LAST` constant: `mobile/src/db/__tests__/measureHistoryMigration.test.ts`): a library row at its old value flips, a row the user already changed stays, and a missing row is fine.
- After the pass: every id in the migration exists in `exercises.json` with the new value, and no id appears in both statements.
