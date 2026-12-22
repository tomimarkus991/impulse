# Exercise settings: bridge training (roadmap 26)

**Status:** Designed with the user on 2026-12-22, not built. Mockups picked: the settings strip on the card (A),
the Settings section on "How you log it", and progress with the best, a chart and the stage grid.

## Problem

A set holds reps, seconds, kg, bands or distance (`workout_set_segment`, `mobile/src/db/schema.ts`). Two bridge
progressions need something else:

- **Belt bridge.** Stand, tilt the pelvis, push the chest up with the arms overhead holding a numbered belt, and lean
  back slowly until the belt touches the ground. A set is slow lean-back reps at one **notch**, sometimes holding at
  the bottom. A higher notch is a shorter belt and a deeper bridge. It comes after an upper-body warm-up.
- **Wall bridge.** A bridge with the hands near a wall, pushing the shoulders toward it until the **nose**, then the
  **chin**, the **neck** and the **chest** touch. Raising the **feet** on a height makes it easier. A set is a hold
  time at one touch point and one feet height.

The feet height is centimetres for one person and named heights (Bench, Chair, Step, Floor) for another, so the user
decides. Making every combination its own ladder exercise was ruled out: too many combinations.

## Decision

An exercise can have up to **2 settings**. A setting is a **number** (a unit, a − / + step, and whether higher or lower
is harder) or an ordered **list** of names, easiest first. A set stores its usual reps, time or kg plus a value for each
setting. Nothing about bridges is hard-coded: Belt bridge and Wall bridge are library exercises that come with
settings, and any exercise the user creates or edits can have them (box height, ring height, grip width).

## Design

### Data

- **`exercise.settings`** (text, JSON, nullable): null uses the library's, like `muscles` and `level`
  (`mobile/src/db/exerciseInfo.ts`). The library's come from a new `settings` field in
  `mobile/src/db/seed/exercises.json`, read through `libraryInfo` (`mobile/src/db/seed/library.ts`). Saving an edit
  stores the whole list; removing every setting of a library exercise stores `[]`, so the library's don't come back.
  Shape:

  ```ts
  type ExerciseSetting =
    | { id: string; name: string; type: "number"; unit: string; step: number; harder: "higher" | "lower" }
    | { id: string; name: string; type: "list"; options: { id: string; name: string }[] }; // easiest first
  ```

  At most 2, in order: the first counts first for the best (see Progress). Ids are generated once and never change, so
  renaming a setting or an option, or reordering options, keeps old sets meaning the same.
- **`workout_set.settings`** (text, JSON, nullable): `{ [settingId]: number | optionId }`. Null for a set without
  settings, and for every set logged before this change. A value whose setting or option no longer exists is kept but
  ignored by the best and the chart, and shown as "—".
- **Set drafts** (`SetDraft`, `mobile/src/workout/types.ts`) get the same optional `settings` map, so planned rows
  carry it through `plannedDrafts` (`mobile/src/workout/plannedDrafts.ts`). A row the user hasn't edited gets a
  settings-only entry, the way a style-only entry works today (it has no segments, so `isDraft` doesn't count it).
- **`ProgressSet`** (`mobile/src/workout/progress/types.ts`) gets the set's `settings`, and the exercise's settings
  reach the records and the chart through `ProgressExercise`.
- **No routine targets.** Template items get nothing new: the values start from last time.
- **Backup** goes to version 11 with both columns. Older backups read as null. The API stores the snapshot body as JSON
  (`api/src/main/resources/db/migration/V2__snapshot_body.sql`), so it needs no change.
- A drizzle migration adds the two columns.

### Logging (option A)

- An exercise with settings shows a **settings strip** at the top of its workout card, under the target line:
  - a number setting as − / value / +, moving by its step, with a short "higher is deeper"-style help line from
    `harder`;
  - a list setting as a row of option buttons, the chosen one filled.
- The strip starts from the **last finished set of this exercise** (this workout first, then last time), the same way
  reps and kg prefill. With no history it starts at the first option, or empty for a number until set.
- Changing the strip changes **every set not yet ticked** on that card, written to the planned drafts, so it survives
  the app closing, and carries on to sets added after, as a planned style does. Ticked sets keep the values they were
  done at.
- Each set row shows its values as **chips** before the reps or seconds ("notch 8 · 5 reps", "Chair · Neck · 15 s").
  Tapping a row opens the set editor as today, which gets the same controls for that one set.
- The target line adds last time's values: "3 × 5 reps · last time notch 7".
- A set can be ticked without a value for a number setting. It then has no value for it and doesn't count for the
  best.

### Setting up

- The **"How you log it"** page of create exercise, and the Logging tab of edit exercise
  (`mobile/src/components/exercises/ExerciseForm.tsx`, `2026-12-21-create-exercise-steps-design.md`), gets a
  **Settings** section under Load: each setting as a row (name, and "List · Bench → Chair → Step → Floor" or
  "Number · notch, higher is harder"), dragged to reorder, and "＋ Add a setting" while there are fewer than 2.
- Tapping a row, or adding one, opens a **setting sheet**: Name; a Number / List switch, shown only while adding (a
  saved setting keeps its type; to change it, remove the setting and add a new one, whose new id leaves old sets under
  the "no longer exists" rule above); for a number, the unit, the
  step and Higher / Lower is harder; for a list, the options from easiest to hardest, dragged to reorder, renamed in
  place, "＋ Add a step", and a remove on each. The last option is marked "hardest". Remove setting sits at the bottom.
- A list needs at least 2 options and a name; a number needs a name and a step above 0. Done is disabled until then.
- Removing a setting from an exercise with logged sets asks first ("Old sets keep their values but won't show them").
- Edits count toward the edit page's "Save N changes" and the tab's changed dot, as the other fields do.

### Progress

- **Comparing two sets** of an exercise with settings: compare the first setting (harder wins), then the second, then
  reps or seconds (more wins). A set missing a value loses to one that has it. For a number "harder" follows the
  setting's direction; for a list, it is the option's position.
- **Best**, on the exercise's progress page and in the records (`mobile/src/workout/progress/records.ts`): the hardest
  set by that order, shown as its values then the reps or seconds ("Notch 9 × 5 reps", "Chair · Neck 15 s"), with its
  date.
- **New record:** a set that beats the best by that order. It shows like the other PR kinds, as a new kind
  `"setting"` added to `PrKind` and `PR_ORDER`. For an exercise with settings it replaces the reps and hold kinds
  (and their `Best.reps` / `Best.hold` on the progress page), which would otherwise fire on more reps at an easier
  notch. Load and band PRs still fire as today.
- **Chart:** a new metric in the chart's toggle (`mobile/src/workout/progress/chart.ts`), named after the first setting
  ("Notch", "Feet"), and the one that opens first for an exercise with settings. It plots the first setting's hardest
  value per workout: a number setting its value, a list the option's position with option names on the axis. The other
  metrics stay in the toggle.
- **Grid:** for an exercise with exactly 2 list settings, that new metric shows a grid instead of a line: the first
  setting's options as rows (easiest at the top), the second's as columns, each reached combination filled, darker for
  more recent, and the best combination marked with its reps or seconds. The other metrics are unchanged.
- **Unchanged:** weekly volume, guardrails, streaks and achievements count these sets like any other set.

### Library

Two new exercises in `mobile/src/db/seed/exercises.json`, with full how-to text per
`2026-12-08-exercise-text-guide.md`:

| Exercise | Logged as | Pattern | Settings |
|---|---|---|---|
| Belt bridge | Reps | mobility | Notch: number, unit "notch", step 1, higher is harder |
| Wall bridge | Hold | mobility | Feet: list Bench → Chair → Step → Floor. Touch: list Nose → Chin → Neck → Chest |

Areas: shoulder, lower_back, wrist, as for Bridge hold. They reach installed phones the way earlier library batches
did.

## Testing

- Pure units, with Jest:
  - comparing sets: first setting, then second, then reps or seconds; number direction; list position; missing values;
    values whose setting or option was removed;
  - the best and the new-record events for an exercise with settings, and that reps and hold PRs don't fire for it;
  - the chart's per-workout series and the grid's reached cells;
  - parsing `exercise.settings` and `workout_set.settings`, the library fallback, and `[]` keeping a library
    exercise's settings removed;
  - the strip's starting values from this workout, then last time;
  - backup round-trip at version 11, and a version 10 backup reading as null.
- On the emulator or the phone: log a belt bridge with the strip, change the notch mid-exercise, close and reopen the
  app, finish, see the best and the chart; log a Wall bridge and see the grid; then replace its Feet list with a cm
  number setting dragged first, log again, and see the old sets show "—" for it and the chart take over from the grid.

## Out of scope

- Planned setting values in routines.
- More than 2 settings on an exercise.
- An upper-body warm-up suggested before the belt bridge.
- Settings on other library exercises.
