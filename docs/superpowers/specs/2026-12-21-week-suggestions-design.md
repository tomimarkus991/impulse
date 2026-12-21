# Week card suggestions (roadmap row 28)

The Progress tab's week card (`mobile/src/components/progress/WeekVolumeCard.tsx`) shows sets per
movement pattern against a suggested range. It tells you a pattern is short but not why that matters
or what to do about it. This change turns the short patterns of the last finished week into
suggestion cards. Each card says why the pattern is short and offers one tap that adds a named
exercise to a named routine.

Layout A, approved on 2026-12-21: the cards sit under the chart where the orange advice lines are now.

## 1. When cards show

- Cards show only when the card is paged to **Last week** (offset −1). Midweek, "This week" looks
  short on almost everything, and weeks older than last week are history.
- On Last week, a card replaces the orange advice line of each pattern that ended the week **under**
  its range (`targetStatus` = "under", `WEEK_TARGET` in `workout/progress/weeklyGuide.ts`). Patterns
  without a target (arms, cardio) never get a card.
- Order follows `weekAdvice`: 0-set patterns first, then the largest gap. At most 3 cards. To share
  that order, `weekAdvice`'s ranking moves into a new exported `adviceItems(rows, push, pull, past,
  max)`. It returns `{ pattern, status, text }[]`. `weekAdvice` becomes `adviceItems(...).map(i =>
  i.text)`, and its output stays exactly as it is now.
- On Last week the cards are built from `withTargets(rows)` even when the week had no sets at all, so
  a skipped week still gets cards. Today an empty week skips `withTargets`
  (`WeekVolumeCard.tsx:85`); the chart keeps that behaviour.
- Patterns **over** their range keep their orange text line, with no button. Cutting sets is the
  user's call. Over lines come after the cards and count toward the same limit of 3 items.
- The push/pull `BalanceBar` stays unchanged.
- On **This week**, the advice lines stay as they are now. Below them a muted line reads
  "Suggestions for next week are on Last week". Tapping it pages back one week. The line is hidden
  when there is no last week to page to (`oldest > -1`, the first week of use).
- Older weeks (offset ≤ −2) keep today's advice lines and get no cards.

## 2. A card

```
Horizontal pull · 2 sets                         −4
Your usual is 8 a week (last 4 weeks) and the range is 6–10.
Under the range 3 of the last 4 weeks.
┌──────────────────────────────────────────────────┐
│ [photo] Add 4 × Ring row to Pull          [ Add ] │
│         you did it 12 Dec · change               │
└──────────────────────────────────────────────────┘
```

- **Title:** pattern name and that week's sets. On the right, in orange, `−gap`, where
  gap = `ceil(min − sets)`.
- **Why line:** "Your usual is {avg} a week (last 4 weeks) and the range is {rangeText}." `avg` is
  the `PatternRow.avg` from `weeklyVolume`, rounded to whole sets (3.8 → 4, 3.4 → 3);
  above 0 but rounding to 0 reads "under 1". When `avg` is 0: "You had no {pattern} sets in the 4 weeks before either. The range is {rangeText}."
- **Streak line** (optional): when 3 or 4 of the 4 weeks before (`PatternRow.weeks`) were also under
  the minimum: "Under the range {n} of the last 4 weeks." Otherwise left out.
- **Action row:** a new 28px `ExerciseThumb`: the user's image, else the library photo, else a
  pattern-colour tile with the first letter. No photo credits; `Picture` in
  `components/exercises/ExercisePicture.tsx` only has square and card shapes, and it shows credits.
  Then "Add {n} × {exercise} to {routine}". When the exercise is already in that
  routine, the text reads "Add {n} sets to {exercise} in {routine}". The second line reads
  "you did it {d MMM}" (left out for a never-done exercise) and then a "change" link.
- **Add button:** a pressable button in the app's button style.
- **No routine to add to** (the user has no routine except Rest or Warm-up): the action row is left
  out. The why lines still show.

## 3. What a card suggests

A pure function decides everything. See §5.

### Sets

`n = min(gap, 4)`, so at least 1 set. Example: 2 sets against a minimum of 6 gives 4. Core at 0
against a minimum of 4 gives 4.

### Exercise

1. Take the non-archived exercise of that pattern with the latest working set in `ProgressSet`
   (log results don't count, same rule as `weeklyVolume`). `ProgressSet` already holds only working
   sets: no warm-ups and no skipped sets (`db/progressHistory.ts`). The date shown is that set's workout
   start.
2. If there is none (the pattern was never trained), take the first non-archived exercise of that
   pattern in seed-library order (`db/seed/exercises.json` order, which runs easiest first).
   `SEED_ORDER` in `workout/exerciseSuggestions.ts` gets exported for this. Warm-up exercises
   (`isWarmup` in `db/seed/library.ts`) are skipped. There is no date line.
3. If neither exists, the pattern gets no action row.

### Routine

Candidates: non-archived presets, minus Rest (`isRestPreset`, `utils/presets.ts`) and warm-up
routines (`isWarmupName`, `workout/warmupRoutine.ts`). Use these existing checks; don't write new
ones.

Patterns are grouped into families:

| Family | Patterns |
| --- | --- |
| pull | vertical_pull, horizontal_pull, straight_arm |
| push | vertical_push, horizontal_push |
| legs | legs |
| core | core |
| wrist | wrist_forearm |
| mobility | mobility |

Pick, in this order:

1. The candidate whose template holds the most **sets** (`template_item.sets`, summed) of exercises
   in the short pattern's family. Rows in the Warm-up section don't count.
2. Ties, or no candidate with any such sets: a candidate whose title's `suggestedPatterns`
   (`workout/exerciseSuggestions.ts`) includes the short pattern.
3. Still tied, or still none: the candidate trained most recently (latest workout with that
   `presetId`). Never trained counts as oldest.
4. Still tied: the lowest preset id.

**change** opens a sheet listing the candidates (colour dot and title). Picking one replaces the
routine on that card only. It is kept in the card's state, not saved, and is forgotten when the
week is paged away or the tab remounts.

## 4. What Add does

- **Exercise already in the routine** as a **plain row** (not in Warm-up, `groupId` null):
  `sets += n` on its first such row. Rows of an exercise group (`groupId` set) are synced copies:
  every group edit rewrites their `sets` (`db/exerciseGroups.ts`). So they are never bumped and
  don't count as "in the routine". An exercise that is only in a group or in Warm-up gets a new
  row. `inRoutine` in §5 follows the same rule.
- **Otherwise:** a new `template_item` goes at the end of the routine's **main** section, built the
  way the routine page builds one (`app/presets/[id].tsx` add flow):
  - `startSetup({ kind, presetId, section: "main", routines, last })` from `workout/addSetup.ts`;
  - `routines` = `loadRoutineSetups(exerciseId)` (`db/templates.ts`), minus rows whose section is
    warmup, so a Warm-up row's values (1 set, no target, no rest) never seed a main row;
  - `last` = `await lastEntry(exerciseId, presetId)` (`db/workoutSession.ts`);
  - `position` from `nextPosition` (`workout/templateLayout.ts`) for the main section;
  - `supersetGroup: null`, `note: null`, `timed: false`;
  - `sets` replaced with `n`.
- One db function writes it and returns what undo needs: the new row's id, or the row's id with its
  old set count. Undo removes the new row (`removeTemplateItems`), or puts the old set count back.
- A toast reads "Added {n} × {exercise} to {routine}" with **Undo**. It uses `Toast` and `UNDO_MS`
  the way `WorkoutToast` does (`components/workout/WorkoutToast.tsx`), modelled on `withUndo` in
  `app/presets/[id].tsx`. The toast is an overlay, so it renders in `app/(tabs)/progress.tsx` outside
  the `ScrollView`. The card reports the add through a callback prop.
- After Add, that card's action row reads "Added ✓" with no button. Undo brings the button back.
  The state is keyed by pattern + routine id, so text that changes after a refocus reload can't
  show a stale "Added". It lives in the card component. Remounting the tab forgets it. Paging away and back keeps
  it for as long as the Progress tab stays mounted.
- Adding to a routine never touches workouts that are already planned or running. They copied their
  rows when they started, same as editing a routine today.

## 5. Code

- **New** `mobile/src/workout/progress/weekSuggestions.ts`: a pure function. Its inputs are the week's
  `PatternRow`s, `ProgressSet[]`, the exercise map, the seed order, the candidate routines with
  their template rows (exerciseId, section, sets) and last-trained time. It returns the cards:
  `{ pattern, sets, gap, avg, underWeeks, range, exercise?: {id, name, lastDone?}, routine?: {id,
  title}, n, inRoutine: boolean }`. Unit tests live in
  `mobile/src/workout/progress/__tests__/weekSuggestions.test.ts`.
- **New** db function in `mobile/src/db/templates.ts` (or a small new `db/weekSuggestions.ts`):
  `addSuggestedSets(presetId, exerciseId, n)` applies §4 in one transaction, calls
  `markDataChanged`, and returns an undo token. It builds new rows as listed in §4. `lastEntry` and `loadTemplate` are async, so it awaits
  them first, then opens the synchronous `db.transaction` with `.run()` writes, like the other
  writes in `templates.ts`. `undoSuggestedSets(token)` reverses it. There is a
  db test in the style of `mobile/src/db/__tests__/createExerciseDb.test.ts`.
- **Loading:** the Progress data comes from `useProgress` (`hooks/useProgress.ts`). It reloads on
  focus and keeps the old `data` only when every result is the same object. A new loader returns
  the candidate routines (id, title, colour), their template rows (exerciseId, section, sets,
  groupId) and each routine's last-trained time. Last-trained is a new query, modelled on the
  per-preset query in `loadRoutineSetups`. The loader is wrapped in `cachedUntilChange`
  (`db/historyCache.ts`) and added to `useProgress`'s results. `WeekVolumeCard` sits in a `useMemo`
  keyed on `data` (`progress.tsx`), so the routines reach it through `data`.
- **UI:** `WeekVolumeCard.tsx` renders the cards (a `SuggestionCard` component if the file grows past
  ~300 lines), the This-week hint line and the routine-change sheet. Icons come from `ui/Icon`.
- No schema change and no new table.

## 6. Out of scope

- Suggestions to remove sets for patterns over their range.
- Suggestions on This week or on older weeks.
- Push/pull balance suggestions (the bar and its text stay).
- Goal-based target ratios, onboarding goals (row 9) and a suggested next week (row 29).
- Changing `WEEK_TARGET` values.

## 7. Testing

- Unit tests for `weekSuggestions`:
  - sets clamp;
  - ordering and the limit of 3;
  - the over line counting toward the limit;
  - the exercise fallback to seed order;
  - archived exercises and routines skipped;
  - Rest and Warm-up never picked;
  - routine family sum, title tie-break, recency tie-break;
  - `inRoutine` detection;
  - streak line counted from `weeks`;
  - `avg` 0 wording input.
- A db test for add (new row with `startSetup` values and `sets = n`), bump (existing row), and undo
  of each.
- Phone check over adb (impulse.dev in front before every tap):
  - page to Last week, see cards;
  - Add, then check the routine page;
  - Undo;
  - change routine;
  - This week shows the hint line.
