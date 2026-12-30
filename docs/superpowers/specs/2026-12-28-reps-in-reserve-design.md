# Reps in reserve per set (roadmap 33)

**Status:** Designed with the user on 2026-12-28, not built. Pictures picked: the question as a chip row under the set
just ticked (B), not on the rest panel (A) or in a sheet (C).

## Problem

The only effort answer is the finish page's 1–10 for the whole workout (`mobile/src/workout/rpe.ts:1`), which is hard
to judge at the end, especially after sets taken to failure. Sets have Easy, Hard and Failed tags
(`mobile/src/workout/setTags.ts:13`), but only behind a long press, so they are rarely set. The Plan (30) cannot tell
a set stopped 2 short from a set ground out to the last rep.

## Decision

- After each work set, ask "How many more could you have done?" (reps in reserve) in one tap, skippable.
- Keep the finish page's 1–10, prefilled from the sets' answers.
- An exercise card no longer folds when its last set is ticked, so the last set's question stays in view.
- The Plan's clean session check counts a 0 answer like a Failed tag, on any work set of the exercise.

## Design

### Which sets ask

A work set (not `warmup`, not `skipped`) of an exercise whose row kind is `reps` or `time` (a hold), outside the
Warm-up section. `duration` and `distance` rows never ask. Rows in the Warm-up section never ask, even though their
sets are not flagged `warmup` and the warm-up timer treats them as `time` (`mobile/src/db/warmupTimer.ts:245`). Timed rows never ask either, wherever they sit: a mobility routine's drills in Main are timed rows (`mobile/src/workout/mobilityRoutines.ts:213`), while a real hold like a front lever is not (decided 2026-12-28). A
per-side set asks once, for the weaker side, the side the Plan already checks.

### The question (B)

Right after a set is confirmed in the card (✓, or saving the editor of a set not yet done; `confirmSet` in
`mobile/src/db/workoutSession.ts:580`), a chip row opens under that set inside the card. Editing a done set
(`updateSet`, `workoutSession.ts:678`) does not open the row again; the label tap covers changes, and since
2026-12-30 the set editor shows the same chips under How it felt (saved with the set). Sets the guided timer logs
(`warmupTimer.ts:258`) do not open the row:

- **Reps:** "How many more could you have done?" `0` `1` `2` `3+`.
- **Hold:** "How much longer could you have held?" `0 s` `{step} s` `{2·step} s` `{3·step} s+`, where
  `step = max(1, round(heldSeconds / 6))` from the set's own seconds. A 5 s front lever asks 0 / 1 / 2 / 3 s+, a
  30 s hold 0 / 5 / 10 / 15 s+, a 60 s plank 0 / 10 / 20 / 30 s+.
- Chips run red, orange, yellow, green (the RPE colours in `rpe.ts`), in the set tag chip style (`TagChip`,
  `SetNoteSheet.tsx`).
- The row closes when a chip is tapped or another set is confirmed. Leaving it unanswered costs nothing.

### Stored value

New nullable column `workout_set.reserve` (int): the chip picked, 0–3, null when not answered. Holds store the chip
too, not seconds; the seconds shown are worked out from the set's held time each time. One rule for both kinds:
0 = nothing left, 3 = "3+" (or "3·step s+").

- Copy from last time, starting rows and ghost values do not copy `reserve`.
- Backup (`mobile/src/backup/backup.ts`) writes and reads it; older backups give null.
- The snapshot upload sends whole rows (`mobile/src/sync/localSnapshot.ts`), and the API stores the body as raw JSON
  (`SnapshotService.java:69`), so the column travels with no API change.

### Showing and changing an answer

- A done set row shows the answer after its values: "2 left", "3+ left", "10 s left", "0 left". Nothing when
  unanswered.
- Tapping that label opens the chip row again; tapping the picked chip keeps it and closes the row (changed 2026-12-30: clearing it there left no way back). The long-press sheet can still clear it.
- The long-press sheet (`SetNoteSheet.tsx`) gets the same row under "How it felt", so an unanswered set can be answered
  later, also in history.
- The progress context line (`mobile/src/workout/progress/context.ts`) adds the best set's answer:
  "Tired · Effort 8/10 · 2 left · 45 s rest".

### Done cards stay open

Today a card that turns done during the visit folds to one line, with confetti (`app/workout/[id].tsx:1806`). New:

- The card stays open; confetti still plays.
- It folds when a set in another card is confirmed. A superset is one card, so its own rows do not fold it.
- Cards already done when the workout opens start folded, as today. Tapping a card still opens and folds it.

### Finish page prefill

When the finish page opens, the workout has no `rpe` yet, and at least one work set has an answer:
`rpe = round(mean(10 − reserve))` over the answered work sets, saved right away (`updateWorkout`), and shown picked in
`RpePicker`. Example: 3+, 2, 1, 0 → 7, 8, 9, 10 → 8.5 → 9. The prefill sets `FinishPage.tsx`'s local `rpe` and `savedRpe`
(`FinishPage.tsx:208`), so the unlocks that depend on `savedRpe` see it. The user changes it with one tap as today.
The effort picker on a finished workout's own screen (`app/workout/[id].tsx:2898`) is not prefilled. It is set once:
editing sets later does not change a saved `rpe`. No answers → the picker starts empty, as today.

### Plan (30) clean session

`cleanSession` (`mobile/src/workout/loadPlan.ts:110`) gets each set's `reserve` (new field on `PlanSession.sets`,
`loadPlan.ts:51`, filled in the `.map` at `mobile/src/db/loadPlans.ts:303`). A work set of the exercise with
`reserve === 0` makes the session not clean, exactly like a `failed` tag, which counts at any load
(`loadPlan.ts:114`). Unanswered sets pass. The tendon spec's
"A clean session" section (`2026-12-22-tendon-load-plan-design.md:74`) and the card's "why" text (`loadPlan.ts:26`)
say so.

### Data flow

1. `confirmSet` saves the set; the card marks that set as asking.
2. A chip tap calls a new `setSetReserve(setId, reserve | null)` (next to `setSetRest`, `workoutSession.ts:737`).
3. Plan sessions: set rows already come whole from `loadSets` (`workoutSession.ts:198`); the `.map` at
   `loadPlans.ts:303` passes `reserve` on.
4. Progress: `ProgressSet` (`mobile/src/workout/progress/types.ts:7`) gets `reserve`, selected and mapped in
   `mobile/src/db/progressHistory.ts:39` and `:84`, for the context line.
5. The finish page reads the work sets' answers to prefill.

### Migration

Add `reserve: int()` to `workoutSetsTable` (`mobile/src/db/schema.ts:203`), then `drizzle-kit generate` (out
`./src/drizzle`), which writes the next numbered SQL file, `meta/_journal.json` and `migrations.js`. Test fixtures of
`SelectWorkoutSet` (e.g. `backup.test.ts`) get `reserve: null`.

### Pure functions

- `reserveOptions(kind, heldSeconds)` → the four chip labels and the question.
- `reserveLabel(kind, heldSeconds, reserve)` → "2 left", "10 s left".
- `rpeFromReserve(reserves)` → number | null.

### Testing

- Unit: `reserveOptions` (5 s, 12 s, 30 s, 60 s holds; reps), `reserveLabel`, `rpeFromReserve` (rounding, empty),
  `cleanSession` with a 0 answer (at and below the load) and with nulls.
- Data: the migration adds the column with nulls; backup round trip keeps `reserve`.
- Phone, over adb: tick a set and answer; tick without answering; the last set keeps its card open until another
  card's set is ticked; the finish page shows the prefilled effort.

## Not in this spec

- Progression suggestions from the answers (3+ on every set → next step now, any 0 → hold): new roadmap item 35.
- `planFromHistory`'s fixed 2.5 reps in reserve stays.
- Warm-up sets, the Warm-up section, `duration` and `distance` rows never ask.
