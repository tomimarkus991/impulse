# Workout Screen and Set Editor Redesign — Implementation Plan

**Goal:** Replace the active-workout screen and set editor with the design in spec `2026-12-02-workout-logging-design.md` §4 ("The screen", "Set editor", "Rest timer", "Interruptions"): a preset-coloured hero that shrinks to a slim bar, a timeline of cards that collapse when done, a block-based set editor, and a floating workout bubble instead of the calendar banner.

**Architecture:** The rules live in pure modules under `mobile/src/workout/` with Jest tests; components only render and call them. No schema change: a drop is a `full` segment with its own load, and a negative's seconds-per-rep go in `seconds`.

**Branch:** `t3/redesign-workout-screen-set-editor`, from `feat/workout-logging`. Commit after each task; before each commit, in `mobile/`: `npx tsc --noEmit`, `npx jest`, `npx prettier --check <touched files>`.

## File structure

```
mobile/src/workout/setBlocks.ts           # pure: SetDraft <-> block editor state, inheritance, drops, per-side mirror, default prefill
mobile/src/workout/sessionFlow.ts         # pure: rows per exercise, done/card state, superset order + next row, progress, collapsed summary
mobile/src/workout/restTimer.ts           # changed: afterConfirm knows rounds (last member of the round rests)
mobile/src/workout/formatSet.ts           # changed: negatives with seconds per rep ("2 × 5 s negative")
mobile/src/workout/formatClock.ts         # pure: elapsed clock "12:04" / "1:02:09"
mobile/src/workout/bubblePosition.ts      # pure: snap to nearest side edge, clamp
mobile/src/db/workoutSession.ts           # + removeSessionExercise
mobile/src/components/ui/useRepeatPress.ts # hold-to-repeat for steppers
mobile/src/components/workout/SetEditor.tsx       # rewritten
mobile/src/components/workout/LoadPanel.tsx       # inline kg + band chips
mobile/src/components/workout/WorkoutHero.tsx     # hero + slim bar + rest strip
mobile/src/components/workout/BodyweightSheet.tsx
mobile/src/components/workout/ExerciseCard.tsx    # rewritten: timeline card (single + superset), collapse, swipe delete
mobile/src/components/workout/Confetti.tsx
mobile/src/components/workout/WorkoutBubble.tsx   # floating bubble, mounted in app/_layout.tsx
mobile/app/workout/[id].tsx               # rewritten screen
removed: RestBar.tsx, ResumeBanner.tsx, sessionResume.ts (+ test)
```

## Tasks

1. **Docs.** Spec update (done) and this plan; review by an agent. Commit `docs(workout): …`.
2. **setBlocks (TDD).** `fromDraft(draft, perSide)`, `toDraft(state)`, `addBlock(state, side, type)` (type `full|partial|negative|drop`; drop copies the inherited load as its own and returns its key), `updateBlock`, `removeBlock` (never the last of a group), `setStartLoad`, `setBlockLoad`, `normalise` (an override equal to the inherited load becomes inherit), `blockLoadLabel`, `defaultDraft(kind, perSide, targetMin, targetMax)`, `editorInitial(ghost | null, …)`. Per-side: RIGHT mirrors LEFT while `mirror` is true; any RIGHT edit clears it. Tests cover inheritance, drop, start-load change following inheriting blocks, per-side copy/mirror/unlink, legacy `both` segments in a per-side exercise, default at the bottom of the range, round trip.
3. **sessionFlow + afterConfirm (TDD).** `exerciseRows(sets, ghosts)` (warm-ups get extra rows), `isDone`, `cardState(members)` (`open|done|skipped`), `supersetOrder(members)` → `[{memberId, row, tag}]` interleaved, `nextRow(order, members)`, `workoutProgress(exercises)`, `summaryLine(members)` (`Chin-up · 10, 9, 8`). `afterConfirm` takes `rows`/`done` counts so a superset rests only after the last member of the round, using the group's last member's `restSec`. formatSet negatives. Update existing restTimer tests.
4. **Set editor UI.** `useRepeatPress`, `LoadPanel`, new `SetEditor` (start-load line, mix bar, blocks with steppers, + Partial/+ Negative/+ Drop per side group, Warm-up chip, Save set). Screen wiring stays the same API (`initial`, `onSave`).
5. **Workout screen.** `formatClock`, `WorkoutHero` (hero + slim bar + rest strip, Finish, ••• Discard, bodyweight chip, progress), `BodyweightSheet`, timeline `ExerciseCard` (single + superset, next-row outline, collapse/reopen, ••• Skip/Edit note/Remove, swipe-left delete with `ReanimatedSwipeable`), `Confetti`, `removeSessionExercise`, dashed + Exercise row. Remove `RestBar`.
6. **Workout bubble.** `bubblePosition` (TDD), `WorkoutBubble` in `app/_layout.tsx` (and drop the banner from `app/(tabs)/index.tsx`) (hidden on `/workout/*`; clock; rest ring; drag + snap; kv-store position). Remove `ResumeBanner` and `sessionResume`.
7. **Review.** An agent reviews the diff against the spec; fix findings.

## Android notes

Static `style` objects plus `useState` pressed state for custom Pressables (a function `style` without `className` lost its background). No elevation on transparent wrappers. Worklets call plain JS functions through `runOnJS`, never object methods.
