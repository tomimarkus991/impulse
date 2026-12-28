# Swipe-to-skip hint (roadmap 9, piece ③)

## Why

The next set row not yet logged can be swiped left to reveal a yellow Skip button (`ExerciseCard.tsx`, `SkipAction`); tapping it skips the set and opens "Why skip this set?". Nothing tells a new user this exists.

## What the user sees

Once the workout has at least one logged set (`detail.exercises.some(we => we.sets.some(s => !s.skipped))`; a logged warm-up set counts), the **hint row** is the first row in screen order that can be swiped to skip. It is the next open row (`row.index === we.sets.length`) of an exercise where all of these hold:
- its card is rendered (not collapsed, its section not folded);
- the card is not locked (a locked card's swipe opens the warm-up question instead, `[id].tsx` `askSkipWarmup`);
- the exercise isn't skipped (a skipped superset member's rows aren't swipeable, `ExerciseCard.tsx:2082`);
- the card shows rows, not an activity clock (a lone duration or distance exercise, `ExerciseCard.tsx:2244-2256`);
- the row exists: `row.index < exerciseRows(we.sets, ghosts.length).length` (`sessionFlow.ts`), so a fully logged card held open has none.

Warm-up rows count like any other. The rule is a pure `hintRow()` in `src/workout/skipHint.ts`. The row is worked out again on every render, so after a log, a skip or an Undo it follows the rule.

- **Peek:** the row slides left once on its own, far enough to show the Skip button, holds for about a second, and slides back. It plays once per workout.
- **Caption:** under the hint row, one line: `← Swipe a set left to skip it` in yellow (`#FFD60A`, 12–13 px), with a ✕ on the right (`#8e8e93`).
- With Reduce Motion on (`useReducedMotion`), there's no peek, only the caption.
- The caption goes away when a set is skipped by swipe, ✕ is tapped, or the workout screen closes.
- If the hint row is logged or skipped, the caption moves to the next hint row (no second peek). After an Undo it moves back.
- The hint shows only on a workout in progress (`isActive` in `[id].tsx`). Finished workouts are still editable (`editable`), but never show it: on them the phase is null, and a swipe-skip there doesn't count either (no `markSwipeSkip`).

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

A workout counts as "shown" when the caption was rendered in it at least once. Reopening a workout already counted shows the hint again without counting, but only while the first run is still going; once it has stopped, reopening shows nothing (this includes the 3rd workout).

## Data

One kv-store key, `workout.skipHint`, written through a small module `src/settings/skipHint.ts` in the style of `src/settings/prSeen.ts` (sync `Storage`, try/catch, a failed write means the hint may show once more):

```ts
type SkipHintState = {
  shownIn: string[];          // workout ids the hint showed in during the first run, at most 3
  stoppedAt: string | null;   // ISO date the first run stopped
  stoppedIn: string | null;   // workout id the first run stopped in
  swipedLater: boolean;       // a set was skipped by swipe in a workout after stoppedIn
  reminderIn: string | null;  // workout id the reminder showed in
  reminderDone: boolean;      // the reminder ended by skip or ✕
};
```

A missing or broken value parses to the empty state (`shownIn: []`, everything else null/false).

## Logic

Pure functions in `src/workout/skipHint.ts`, unit tested. The phase is worked out once when the workout opens and passed in, never guessed from the stored fields later.

- `skipHintPhase(state, workoutId, now): "first" | "reminder" | null`
  - `"first"` if `stoppedAt` is null and (`shownIn` has fewer than 3, or includes `workoutId`).
  - `"reminder"` if `stoppedAt` is at least 30 days before `now`, `swipedLater` and `reminderDone` are false, `workoutId !== stoppedIn`, and `reminderIn` is null or equals `workoutId`.
  - Otherwise null.
- `markShown(state, phase, workoutId, now)`
  - `"first"`: adds `workoutId` to `shownIn` once. When that makes 3, sets `stoppedAt = now`, `stoppedIn = workoutId`. The caption stays for the rest of this workout.
  - `"reminder"`: sets `reminderIn = workoutId`.
- `markStopped(state, phase, workoutId, now)` (✕, or the swipe below)
  - `"first"`: if `stoppedAt` is null, sets `stoppedAt = now`, `stoppedIn = workoutId`. If the 3rd workout already set it, nothing changes, so the reminder still comes.
  - `"reminder"`: sets `reminderDone = true`.
- `markSwipeSkip(state, phase, workoutId, now)`: on every skip by swipe, hint showing or not. If `stoppedIn` is set and `workoutId !== stoppedIn`, sets `swipedLater = true`. Then calls `markStopped` when `phase` is not null.

A reminder workout that ends without skip or ✕ needs no write: `reminderIn` names it, so the phase is null for every other workout.

Walk-through:
- A new user swipes in workout 1. The first run stops there, and the reminder comes 30 days later unless they swipe in another workout first.
- After 3 workouts with no action, it stops in the 3rd; ✕ in the 3rd changes nothing. The reminder comes 30 days later.
- ✕ during the reminder ends it. Reopening the reminder workout shows it again until skip or ✕.

## Wiring

- `app/workout/[id].tsx`:
  - On open it reads the state into a ref and computes the phase once; when `!isActive` the phase is null. Finishing from this screen (`endNow`, then `FinishPage`'s `onDone`) leaves the screen open on a finished workout, so the hint row and caption are passed only while `isActive && phase != null`, checked on every render. The ✕ handler checks `isActive` too.
  - The caption stays out of piece ②'s hint slot, so it never holds back a coach mark for the whole workout. It renders only while the slot is free (`useHintSlot()` from `src/components/hints/hintSlot.ts` returns null) and hides while a coach mark holds it, then comes back. Hiding this way is not a ✕ and changes no state. Every `mark*` call updates the ref, then writes it, so later writes never use stale values.
  - It works out the hint row from `detail.exercises`, the locks and the collapsed or folded state (the rule above), and passes it to that card. A local `captionClosed` flag hides the caption after ✕ or a swipe-skip.
  - `markSwipeSkip` goes inside the `whenOpen` callback of `onSkipSet`, next to `skipSet`, so a locked card's swipe doesn't count. It runs only when `isActive`. Warm-up timer skips (`useWarmupTimer.ts`) and spot-lock skips (`spotLock.ts`) don't count.
  - A `peekPlayed` ref makes the peek play once per workout, even when a card remounts its rows (collapse and reopen, or the row switching between plain and swipeable).
  - The first time the caption actually renders in this workout, it calls `markShown`. No hint row (or no slot) means no caption, so the workout isn't counted.
- `src/components/workout/ExerciseCard.tsx`: a superset card holds several exercises, so the card gets `skipHint: { weId: string; rowIndex: number; peek: boolean; onClose: () => void; onPeeked: () => void }` naming the exercise and row it applies to; only that row uses it. With `peek` that row opens its `ReanimatedSwipeable` through a ref (`openRight()`), waits about 1 s, `close()`s it and calls `onPeeked`. It renders the caption under the row, whose ✕ calls `onClose`.

## Untouched

How skipping works, the "Why skip this set?" sheet, deleting logged sets by swipe, the swipe thresholds (`SWIPE`).

## Testing

- `src/workout/__tests__/skipHint.test.ts`: `hintRow()` for a superset member, a skipped member, a locked card, a collapsed or folded card, an activity card, a fully logged card held open, and no logged set yet; the 3-workout limit, reopening the same workout, stop on ✕, stop on swipe, ✕ in the 3rd workout keeps the reminder, the 30-day reminder, a swipe in the stopping workout keeps the reminder, a swipe in a later workout cancels it, the reminder in one workout only.
- `src/settings/__tests__/skipHint.test.ts`: parse of missing and broken values, round trip.
- Component test: the caption renders on the hint row and ✕ calls the handler.
- Emulator: first workout shows the peek and caption; swipe-skip stops it; with the date moved 31 days on and no swipe, it shows once more.
