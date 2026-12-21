# Training tab (Presets, Exercises and Groups in one tab)

**Date:** 2026-12-21
**Roadmap:** row 24, Presets tab redesign
**Status:** Design approved

## Problem

The Presets tab is only a list of presets with week dots, so it gets little use. The exercise library
and the groups live on a separate Exercises screen that is reached only from Settings
(`mobile/app/settings.tsx:283-288`).

## Decision

Layout A of three shown as pictures: one tab with a sliding Presets / Exercises / Groups switch at the
top. The tab is renamed **Training**. The separate Exercises screen and its Settings row are removed.

## Design

### Navbar

- The tab's label becomes "Training"; the icon stays `barbell` (`mobile/src/components/ui/ChalkTabBar.tsx:20`).
- The route keeps its name, `presets` (`mobile/app/(tabs)/presets.tsx`), so `/presets/[id]` and every
  link into a routine page keep working.

### Screen

- Header: the title "Training" on the left, the ＋ New pill on the right.
- Under the header: `SlidingTabs` with Presets, Exercises and Groups, the same control
  `mobile/app/exercises.tsx` uses today.
- The chosen part stays while the app is open (the tab screen stays mounted). It starts on Presets.
- Only the Presets part sits in a `ScrollView`, as today. The Exercises and Groups parts render
  outside it, so the picker's own list is never nested in a ScrollView.
- The screen loads the exercises and reloads them on focus (`useFocusEffect`), because routine pages,
  group pages and workouts create exercises too. It passes them to the Exercises part and the
  name map to the Groups part (`GroupList` needs `names`).

### The three parts

- **Presets:** today's list, unchanged: legend, day letters, week dots, the inline new-preset form,
  and the empty text.
- **Exercises:** today's library: `ExercisePicker` with search, filters and the info panel, plus the
  edit sheet (`ExerciseForm`) and the remove question (`AskSheet`). Users edit their own exercises;
  a development build may edit library exercises too (`__DEV__ || isPersonal(id)`), as today.
  Typing a name that isn't found still offers to create it (`onCreate={name => ...}`), and the picker
  keeps the screen's background colour (`SCREEN_COLOR`, `#151514`).
  Android back first closes an open info or filter panel (the picker's own `BackHandler`); a tab
  screen has no back arrow, so `backRef` is not needed. Because the tab stays mounted, the picker's
  back listener must not catch back on another screen: the panels close when the tab loses focus
  (or the listener runs only while it is focused).
- **Groups:** today's `GroupList`. Tapping a group opens `/groups/[id]`. The list reloads on focus,
  because a group's page may rename, change or delete it.

### ＋ New

| Part | What New does | Screen-reader label |
| --- | --- | --- |
| Presets | Opens the inline new-preset form (hidden while it is open, as today) | "New preset" |
| Exercises | Opens the create form in the sheet | "New exercise" |
| Groups | Opens the name sheet; Make group opens the new group's page | "New group" |

### Creating an exercise from a workout

The workout's add and swap pickers send "create exercise" to `/exercises` today
(`mobile/app/workout/[id].tsx:3152-3155` and `:3179-3182`). Instead the create form opens in the same
sheet, the way routine pages do it (`mobile/app/presets/[id].tsx:1573-1587`):

- **Add picker:** the form replaces the picker, and the sheet's `fill` is off while it shows (as on the
  routine page). Saving creates the exercise, reloads the list explicitly (`loadExercises()`; the
  workout's focus reload was only there for the trip to the library screen), and adds it to the workout
  as if it had been picked. The `onToggle` add branch (`mobile/app/workout/[id].tsx:3117-3129`) moves into
  one `addPicked(e)` function that both use. The created name joins `addedNames`, so the summary toast
  the workout already shows when the picker closes covers it; there is no separate "created" toast.
  Cancel goes back to the picker. Closing the sheet clears the typed name.
- **Swap picker:** saving creates the exercise and makes it the swap's pick, which then asks how many
  sets to swap, as a picked exercise does today.
- The typed search text becomes the form's starting name.

### Removed

- `mobile/app/exercises.tsx`
- Its `Stack.Screen` in `mobile/app/_layout.tsx:214`
- The Exercises row (and the divider after it) in Settings' Training section
- Every `router.push("/exercises")` (only the two in the workout, replaced above). `typedRoutes` is on
  (`mobile/app.config.ts`), so `tsc` must pass once the route types regenerate without `/exercises`
- The "Settings → Exercises" mention in `docs/superpowers/specs/2026-12-02-workout-logging-design.md`
  becomes "Training → Exercises"

### Code shape

- `mobile/src/components/training/ExerciseLibrary.tsx`: the Exercises part (picker, edit sheet, remove
  question). It takes a way for the screen's New button to open the create form.
- `mobile/src/components/training/GroupsPart.tsx`: the Groups part (list, name sheet, reload on focus).
- `mobile/app/(tabs)/presets.tsx` keeps the presets list and gains the header, the switch and the New
  routing. The list's row and dot components may move to `mobile/src/components/training/` if the file
  grows past what it holds today.

### Untouched

- Routine pages (`/presets/[id]`) and group pages (`/groups/[id]`)
- `ExercisePicker` itself, apart from the back-listener fix above if it has to live there
- The create exercise form itself (its redesign is roadmap row 25)

## Testing

- `npx tsc --noEmit` and the jest suite.
- On the phone (dev app): switch between the three parts; New on each part; Android back with a filter
  panel open; a filter panel left open, then a routine page opened: back leaves the routine page;
  an exercise created on a routine page shows in the Exercises part; a group renamed on its page shows
  the new name in the list; Settings has no Exercises row; in a workout, create from the add picker
  (added, toast) and from the swap picker (asks how many sets).
