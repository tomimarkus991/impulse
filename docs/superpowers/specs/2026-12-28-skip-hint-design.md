# Swipe-to-skip hint (roadmap 9, piece ③)

## Why

The next set row not yet logged can be swiped left to reveal a yellow Skip button (`ExerciseCard.tsx`, `SkipAction`); tapping it skips the set and opens "Why skip this set?". Nothing tells a new user this exists.

## What the user sees

Once the workout has at least one logged set, the first skippable row in screen order is the **hint row**:

- **Peek:** the row slides left once on its own, far enough to show the Skip button, holds for about a second, and slides back. It plays once per workout.
- **Caption:** under the hint row, one line: `← Swipe a set left to skip it` in yellow (`#FFD60A`, 12–13 px), with a ✕ on the right (`#8e8e93`).
- With Reduce Motion on (`useReducedMotion`), there's no peek, only the caption.
- The caption goes away when a set is skipped by swipe, ✕ is tapped, or the workout screen closes.
- If the hint row is logged or skipped, the caption moves to the next skippable row (no second peek).
- The hint shows only on a workout that's open for logging (rows are skippable). It never shows on read-only or finished workouts.

## When it shows

The hint runs in at most 3 workouts, then a single reminder:

1. **Start:** the hint shows in each workout until it stops.
2. **Stops** at the first of:
   - a set skipped by swipe (`onSkipSet`),
   - ✕ tapped on the caption,
   - the hint has shown in 3 different workouts.
3. **Reminder:** 30 days after it stopped, the hint shows in one more workout, then never again.
   - No reminder if a set was skipped by swipe in those 30 days.
   - During the reminder, skip or ✕ ends it the same way; if neither happens, it still ends with that workout.

A workout counts as "shown" when the caption was rendered in it at least once. Reopening the same workout does not count again.

## Data

One kv-store key, `workout.skipHint`, written through a small module `src/settings/skipHint.ts` in the style of `src/settings/prSeen.ts` (sync `Storage`, try/catch, a failed write means the hint may show once more):

```ts
type SkipHintState = {
  shownIn: string[];          // workout ids the hint showed in during the first run, at most 3
  stoppedAt: string | null;   // ISO date the first run stopped
  reminderIn: string | null;  // workout id the reminder showed in
  reminderDone: boolean;      // the reminder ended
  lastSwipeSkipAt: string | null; // ISO date of the latest skip by swipe
};
```

A missing or broken value parses to the empty state (`shownIn: []`, everything else null/false).

## Logic

Pure functions in `src/workout/skipHint.ts`, unit tested:

- `skipHintDue(state, workoutId, now): boolean`: whether this workout shows the hint.
  - First run: true if `stoppedAt` is null and (`shownIn` has fewer than 3, or already includes `workoutId`).
  - Reminder: true if `stoppedAt` is at least 30 days before `now`, `reminderDone` is false, `lastSwipeSkipAt` is not after `stoppedAt`, and `reminderIn` is null or equals `workoutId`.
  - Otherwise false.
- `markShown(state, workoutId, now)`: in the first run, adds `workoutId` to `shownIn` (once); when that makes 3, sets `stoppedAt = now`. In the reminder, sets `reminderIn = workoutId`.
- `markStopped(state, now)` (✕ or swipe-skip): in the first run sets `stoppedAt = now`; in the reminder sets `reminderDone = true`.
- `markSwipeSkip(state, now)`: sets `lastSwipeSkipAt = now`, then `markStopped` if the hint is running.
- A reminder workout that ends without skip or ✕ needs no write: `reminderIn` names that workout, so `skipHintDue` is false for every other workout. The reminder shows in exactly one workout.

Every swipe-skip calls `markSwipeSkip`, whether the hint is showing or not, so the reminder can be skipped for users who already use the swipe.

## Wiring

- `app/workout/[id].tsx`: reads the state once when the workout opens, computes `skipHintDue`, picks the hint row (first skippable row in screen order once at least one set is logged), and passes it to the cards. `onSkipSet` also calls `markSwipeSkip`. The ✕ calls `markStopped`. The first time the caption renders in this workout, it calls `markShown`.
- `src/components/workout/ExerciseCard.tsx`: the hint row gets a `skipHint: { peek: boolean }` prop. With `peek` it opens its `ReanimatedSwipeable` through a ref (`openRight()`), waits about 1 s, and `close()`s it; it plays once per mount of that row in the workout. It renders the caption under the row.

## Untouched

How skipping works, the "Why skip this set?" sheet, deleting logged sets by swipe, the swipe thresholds (`SWIPE`).

## Testing

- `src/workout/__tests__/skipHint.test.ts`: the 3-workout limit, reopening the same workout, stop on ✕, stop on swipe, the 30-day reminder, no reminder after a recent swipe, the reminder in one workout only.
- `src/settings/__tests__/skipHint.test.ts`: parse of missing and broken values, round trip.
- Component test: the caption renders on the hint row and ✕ calls the handler.
- Emulator: first workout shows the peek and caption; swipe-skip stops it; with the date moved 31 days on and no swipe, it shows once more.
