# Create exercise in three steps

**Date:** 2026-12-21
**Roadmap:** row 25, Create exercise redesign
**Status:** Design approved

## Problem

The create exercise form (`mobile/src/components/exercises/ExerciseForm.tsx`) is one long scroll:

- a big empty preview card at the top;
- then Name and eight stacked sections;
- Cancel and Save only at the very bottom.

The user named four problems: it is too long to scroll, the empty preview takes half the screen, Save
is far away, and a photo can only be added when editing (`ExerciseForm.tsx:337-344`).

The form opens in place from:

- the Exercises part of the Training tab (`ExerciseLibrary.tsx`);
- routine pages (`app/presets/[id].tsx`);
- group pages (`app/groups/[id].tsx`);
- the workout's add and swap sheets (`app/workout/[id].tsx`);
- `LogResultSheet.tsx`;
- `GoalSheet.tsx`.

## Decision

Layout B of three shown as pictures: creating is three short steps with the buttons pinned at the
bottom. Editing shows the same three pages as tabs.

## Design

### The three pages

1. **Name it:** a photo box ("＋ Add photo", showing the photo once one is picked), the Name field
   and Movement pattern (all its chips).
2. **How you log it:** Logged as (Reps / Hold / Duration / Distance), Sides and Load. Each keeps its
   one-line help, which changes with the choice, as today (`KIND_HELP`, `SIDE_HELP`, `LOAD_HELP`).
3. **Muscles & more:** the body map and muscle pills (with the glute parts), Equipment, Level and
   Stressed areas. Its subtitle says "optional".

The big preview card goes; the photo box on page 1 takes its place.

### Creating

- A line of three progress dashes sits above the title. The title reads "New exercise" on page 1,
  then the page's name. A subtitle reads "Step N of 3", followed by " · <name>" from page 2 on.
- The pinned bar holds:
  - page 1: Cancel and Next;
  - page 2: Back and Next;
  - page 3: Back and Save.
- Next on page 1 is disabled until there is a name and a pattern. These are the two fields that are
  required today (`valid`, `ExerciseForm.tsx:277`). Page 2 always has values; page 3 is optional.
- The Android back button and a drag down on the sheet go back one page. On page 1 they close the
  form; see "Back through the pages" for what each caller shows then.
- The Name field is focused when the form first opens, as today, but not when Back returns to
  page 1. Next dismisses the keyboard.
- Only the current page is mounted. The values live in the form, so nothing is lost, and a hidden
  page's scroller can't keep the sheet's drag from working (`Sheet.tsx:139-152`, `308-316`).

### Editing

- The title is "Edit exercise". Under it, a tab switch: Name · Logging · Muscles. There are no
  dashes and no Next.
- A tab shows the orange changed dot (`CHANGED`) when anything on its page changed. Each section
  keeps its own dot and ↺ Undo, as today.
- The pinned bar holds the remove button (when `onRemove` is given), Cancel and
  "Save N changes" / "No changes", as today. It works from any tab.
- The photo on the Name tab saves the moment it is picked, as today (`PhotoButtons`).
- Back and a drag down close the form, as today.

### Photo on create

- The photo box opens the photo picker. `pickExerciseImage` can't be reused as is: it names the
  file after the exercise id, writes to the database and deletes the old file
  (`mobile/src/db/exerciseImages.ts:54-59`). So `exerciseImages.ts` gets:
  - `pickImageFile()`: picks, checks (JPG/PNG, up to 10 MB) and copies the photo into the images
    folder as `new-<timestamp>.<ext>`, and returns the name or null. `pickExerciseImage` uses it
    for the shared steps.
  - `deleteImageFile(name)`: deletes a copied file.

  Nothing reads the id prefix of a file name, and the photo file never syncs (it stays on the
  phone, `schema.ts:55`), so the `new-` name is safe.
- `createExercise(input, image?)` takes the file name as a second argument and stores it.
  `ExerciseInput` doesn't change, so an edit can never send `image` and wipe a saved photo.
- Save hands the name to the caller: `onSave(input, image)`. Every caller passes it on to
  `createExercise`.
- A copied photo that is not saved is deleted:
  - when the form unmounts (Cancel, back, drag down, or the parent sheet closing). The form marks
    the photo as kept just before it calls `onSave`, so the unmount that follows a save keeps it.
    If the save then fails, one unused file stays behind; that is accepted;
  - when a second photo is picked (the first copy goes);
  - when the small ✕ on the photo box is tapped.
- The same errors as today show in an alert.

### Pinned bar and scrolling

- Each page scrolls on its own, and the bar stays at the bottom of the sheet above the safe area.
  The form needs its own scroller, so every caller shows it with the sheet's `fill`, and the form
  uses `SheetScrollView` (`mobile/src/components/ui/Sheet.tsx:216`).
- The form's `SheetScrollView` passes `keyboardShouldPersistTaps="handled"`. With `fill` the sheet's
  own ScrollView, which sets it (`Sheet.tsx:421`), is gone, so the first tap on a chip would
  otherwise only close the keyboard.
- The caller comments that say the create form needs the sheet's scroll (for example
  `app/presets/[id].tsx:1570`) go.
- The bar rises with the keyboard while the Name field is focused. Today this is unverified: check
  it on the phone.

### Back through the pages

- The form takes a `backRef` (the same pattern as `ExercisePicker`'s): calling it goes back one page
  and returns true, or returns false on page 1 and when editing. Each caller makes its own
  `formBack` ref for it, apart from `pickerBack`.
- Each caller's `stepBack` asks the form first:
  - **Workout add and swap sheets, `LogResultSheet`, `GoalSheet`:** form first, then close the form
    and show the picker, as these do today (`app/workout/[id].tsx:3103-3105`, `3182-3186`,
    `LogResultSheet.tsx:218-226`, `GoalSheet.tsx:222-231`).
  - **Routine and group pages:** today back on the form closes the whole sheet, because `pickerBack`
    is empty while the picker is unmounted (`app/presets/[id].tsx:1568`, `app/groups/[id].tsx:434`,
    `ExercisePicker.tsx:516`). They change to match the workout: form first, then back to the
    picker, then the picker's own back.
  - **`ExerciseLibrary`:** its sheet has neither `stepBack` nor `fill` today
    (`ExerciseLibrary.tsx:66`). It gets both: `stepBack={() => formBack.current?.() ?? false}`.

### Unchanged

- The fields, their values, the defaults and what is saved.
- The changed dots, Undo and the save-count label when editing.
- How each caller saves, reloads and picks the created exercise (apart from passing `image` on).

## Testing

- **Unit tests** (plain jest; the project has no component test library): the form's rules move
  into a pure module, `mobile/src/workout/exerciseFormSteps.ts`, with tests for:
  - whether a page can go on (page 1 needs a name and a pattern);
  - the page back one from each page (none from page 1);
  - which tabs have changes, from the per-field `changed` flags;
  - `createExercise` storing `image` when given, as a db test next to the existing ones in
    `mobile/src/db/__tests__`, mocking `expo-crypto`, `sync/upload` and `_layout` as
    `exerciseGroupsDb.test.ts:45-47` does.
- **Phone checks:**
  - create from the Exercises part, with a photo;
  - create from a workout's add sheet and from a routine page, where back steps through the pages
    and then returns to the picker;
  - the keyboard on page 1 with the pinned bar;
  - edit an exercise: switch tabs, see the dot, undo, save;
  - cancel after picking a photo, then check the images folder has no new file.

## Out of scope

- New fields, or changes to the body map, the equipment grid or the chips.
- How the library and pickers show the photo.
