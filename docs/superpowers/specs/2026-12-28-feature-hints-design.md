# Hints when a feature first matters (roadmap 9, piece ②)

## Why

The persona walkthrough found controls a new user can't read:

- the "1 left" chip on a logged set;
- the step chips under − / +;
- the rest countdown;
- an effort score of 9 already picked on the finish screen;
- a badge level with no explanation;
- a Progress tab whose push/pull bar and "X is behind" card mean nothing yet.

Each one needs a sentence, once, at the moment it first appears.

## What the user sees

A **coach mark** is a yellow (`#FFD60A`) bubble with dark text (`#1a1a1a`), 12–13 px, and a small arrow pointing at the control. It has:

- a bold title line;
- one or two lines of body text;
- a ✕ in the top right;
- a "Got it" link, or "Next" during the Progress tour.

How it behaves:

- **One at a time.** A hint that becomes ready while another is showing waits, and shows as soon as the slot is free.
- **Closing for good.** ✕, "Got it" or tapping the control it points at closes it for good: the control's own `onPress` calls `close()`.
- **Closing without marking it seen.** The hint closes but shows again the next time it is ready if:
  - its screen goes away;
  - the list it sits in scrolls;
  - its target is not fully inside the window when measured. In that case it doesn't open at all.
- **No backdrop.** The overlay uses `pointerEvents="box-none"`, so everything else on the screen still works. It does not copy `PopoverMenu`'s full-screen backdrop.
- **Placement.** It sits above or below the control, whichever has room, inside the screen edges, and never covers the control.
- **Motion.** It appears with a short fade and scale (`FadeIn`, `ZoomIn`). With Reduce Motion on there is no animation.
- **Screen reader.** It is announced, and ✕ and "Got it" are buttons.

## The hints

| id | Where and when | Title | Body |
|---|---|---|---|
| `reserve` | Workout: the first time the reps-left chips open under a ticked set, before any pick (`ExerciseCard.tsx`, the `ReserveChips` row; changed 2026-12-30, it used to wait for the first answer) | How much was left? | Tap how many more reps (or seconds) you could have done. Most working sets end with 1–3 left. It shows on the set after, tap it to change. |
| `rest` | Workout: the first time a rest countdown shows. It points at the countdown in the hero, or in `SlimBar` when the hero is scrolled away (`WorkoutHero.tsx`). Not shown over sheets (`RestBanner`). | Rest between sets | It starts after a set. −30 s and +30 s change it, Skip ends it. |
| `steps` | Set editor: the first time it opens on a hold. It points at the step chips under the seconds in `SetEditor`, not the kg row in `LoadCard`. Reps have no step chips. | How much − / + changes | Pick the step here, e.g. 5 s or 15 s. |
| `effort` | Finish screen: the first time "How hard was it?" shows a prefilled value (`FinishPage`, `prefill`), after the Elite reveal (`CardMoment`) has closed | We guessed {n} | From your "left" answers. Tap a number if it felt different. |
| `badge` | Finish screen: the first unlocked badge (`UnlockedSection`), after `CardMoment` has closed | Your first badge | Badges run Beginner to Elite. Harder steps, more reps, longer holds or more kg, and steady training unlock more. |
| `balance` | Progress tour, step 1: the push/pull bar (`BalanceBar` in `WeekVolumeCard`), or its "No push or pull sets that week" line | Push vs pull balance | Sets this week. Aim for at least as much pull as push to keep shoulders healthy. |
| `next` | Progress tour, step 2: the Next workout card | Next workout | The group furthest behind its weekly sets, skipping any trained in the last 2 days. Start begins a workout with these exercises added. |
| `achievements` | Progress tour, step 3: the achievements card (`ProgressTabCard`) | Achievements | Badges for moves, strength, streaks and smart training, plus goals you set. |
| `changeStep` | Exercise menu: the first time it opens on an exercise with a "Change step" item (`ExerciseMenuSheet`) | Change step | Swap to an easier or harder step of this move, for this workout only. |
| `fromCode` | Workouts tab: the first time "Add from code" is on screen (`presets.tsx`) | Add from code | Paste a code a friend shared to copy their workout. |
| `readiness` | Workout start: the first time the readiness card shows (`ReadinessCard`) | How do you feel? | Tired or Wrecked offers a lighter version of today's workout. |
| `firstStart` | Preset page: the Start workout button. Owned by piece ④, which says when it shows | Ready to go | Start when you're set up. Tick each set as you finish it; swipe a set left to skip it. |

**Closing.** Every hint closes with "Got it", except the first two tour steps, which use "Next".

**Groups.** Groups get no hint. A new user always sees `GroupsEmpty` first, and it already explains them.

**Before building.** Each text is checked again against the real behavior when the plan is written. If any wording turns out wrong, fix it in this spec first.

## Progress tour

The tour runs on the first Progress visit after the first finished workout.

- **Order.** It scrolls each target into view, waits for the scroll to settle, measures, then shows the step. The steps go one after another.
- **Missing targets.** A step whose target isn't rendered is skipped. For example, `NextWorkoutCard` renders nothing when no group is behind, and `ProgressTabCard` renders nothing until its data loads. Skipped steps are not marked seen.
- **Ending early.** ✕ on any step ends the tour and marks all three seen.
- **While it runs.** Scrolling by hand during the tour also ends it, without marking anything seen.

## Hosts: Modals and sheets

A coach mark has to render in the same window as its target. Sheets are Modals (`Sheet.tsx`), so the screen-level overlay would draw behind them.

- **Targets inside a `Sheet`** (`steps` in SetEditor, `changeStep` in ExerciseMenuSheet) render through the Sheet's `front` prop, which draws above the sheet inside its Modal. Measuring waits until the sheet's slide-in has finished. Unverified: whether a measurement taken during the slide-in comes out wrong.
- **Targets inside `FinishPage`** (`effort`, `badge`): it is a full-screen Modal, so the coach mark renders inside it. None of these hints navigate. A route pushed from the finish page would open behind it.
- **Everything else** renders in the screen's own tree.

## Data

All hints share one kv-store key, `hints.seen`: a JSON array of hint ids.

`src/settings/hintsSeen.ts` reads and writes it, in the style of `src/settings/prSeen.ts` (sync `Storage`, try/catch).

- A missing or broken value parses to an empty list.
- A failed write means the hint may show once more.
- Exports: `isHintSeen(id)`, `markHintSeen(id)`, `markHintsSeen(ids)`, `resetHints()`.
- A listener set with `useSyncExternalStore`, so a hint marked seen on one screen never shows again on another screen that is still mounted.

## Components

- **`src/components/hints/hintSlot.ts`**: the one-at-a-time slot.
  - It holds one id or null.
  - `claimHintSlot(id)` returns `true` only if the slot was free or already held by `id`. It checks and sets in one synchronous step, so two hints that become ready in the same render can't both claim it.
  - `releaseHintSlot(id)` frees the slot.
  - `useHintSlot()` re-renders waiting hints when the slot frees.
  - Piece ③'s skip caption never claims the slot: it reads `useHintSlot()` and hides while a coach mark holds it. A caption that can stay up for a whole workout would otherwise hold back every coach mark behind it.
- **`src/components/hints/CoachMark.tsx`**: the bubble.
  - Props: `anchor` (a `MenuAnchor` window rectangle), `title`, `body`, `action?: { label; onPress }` and `onClose`.
  - It renders wherever its host puts it (see Hosts).
- **`src/components/hints/useHint.ts`**: `useHint(id, ready)` returns `{ show, anchor, targetRef, measure, close, dismiss }`.
  - `show` is true when all of these hold: `ready`, the id is unseen, the slot is claimed, and the target measured fully inside the window.
  - `targetRef` goes on the target, and `measure()` runs `measureInWindow` on it.
  - `close()` marks the hint seen and releases the slot.
  - `dismiss()` releases the slot without marking it seen. Unmount and scroll call this.
- **`src/components/hints/useTour.ts`**: steps through a list of ids, built on `useHint`. It takes a `scrollTo(y)` callback.
- **`src/workout/hints.ts`**: the hint ids and texts from the table, so the copy lives in one place.

## Settings

A **Reset hints** row goes in the Training section of Settings, with the subtitle "Show tips again".

- It clears `hints.seen` and the skip hint state (`workout.skipHint`, piece ③).
- Piece ④'s guide comes back as well, because it ends with `firstStart`.
- A toast confirms: "Hints will show again".

## Untouched

- The behavior of every control a hint points at.
- The swipe-to-skip hint (piece ③), which keeps its own logic, caption and key. It only shares the slot.

## Testing

- **`src/settings/__tests__/hintsSeen.test.ts`**: parse of missing and broken values, mark, reset.
- **`src/components/hints/__tests__/hintSlot.test.ts`**: one holder at a time, the same id claiming again, release.
- **`src/components/hints/__tests__/useHint.test.tsx`**:
  - shows when ready, unseen and in the window;
  - a second hint waits, then shows when the slot frees;
  - `close` marks the hint seen;
  - `dismiss` and unmount don't mark it seen.
- **`src/components/hints/__tests__/useTour.test.tsx`**:
  - steps in order;
  - a missing target is skipped;
  - ✕ marks all three seen.
- **`src/components/hints/__tests__/CoachMark.test.tsx`**: renders the title and body; ✕ and the action call their handlers.
- **Emulator, fresh install:**
  - log a set and see `reserve` over its chips; after closing it, see `rest`;
  - open the set editor and see `steps` above the sheet;
  - finish and see `effort` and `badge`;
  - open Progress and walk the tour;
  - Reset hints in Settings brings them back.
