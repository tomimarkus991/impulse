# First workout guide (roadmap 9, piece ④)

## Why

A new user opens the empty Pull preset and reads "No exercises yet. Without exercises this preset stays a plain calendar event" (`app/presets/[id].tsx`). Nothing says what Warm-up, Main and Accessory are for, or which to fill first. The item editor's section tabs (`TemplateItemCard.tsx`, `SlidingTabs` with `SECTION_LABEL`) change things the user can't see: a move to Warm-up quietly drops the rest.

## What the user sees

### Empty preset

On a preset with no exercises, the "No exercises yet" line (`[id].tsx:1258-1262`) is replaced by `SectionGuide` (`src/components/presets/SectionGuide.tsx`): three dashed guide cards, one per section, each under a section header drawn like the existing ones (dot, label, hairline, in `SECTION_COLOR`). `SectionGuide` draws its own headers, because the section loop skips empty sections (`[id].tsx:1269`; `canAddWarmup` is false on an empty preset, `:1109-1110`). The primary **Add exercise** button (`addButton`, `:1117-1127`) is hidden while the cards show, since each card has its own button:

- **Warm-up:** "5–10 min to get warm". Body: "Light moves for the joints you'll use. Add your Main moves first and a ready warm-up for them shows up here." Button **+ Add warm-up** opens the picker with warm-ups only (`setPickTo("warmup")`, as the existing dashed warm-up button does).
- **Main:** "The moves you're getting better at". Body: "2–4 exercises, 3 hard sets each." Button **+ Add exercise** opens the picker for Main (`setPickTo("main")`).
- **Accessory:** "Extras at the end". Body: "Smaller work like core, grip or arms. Optional, skip it on short days." Button **+ Add accessory** opens the picker for Accessory (`setPickTo("accessory")`). The picker's suggestions then use `suggestFor="Core"` (a name `suggestedPatterns` knows), so they read "Suggested for Core" instead of the preset's own pattern. A group picked from there still lands in its own section (`pickGroup`, `:725-739`); that's accepted.

The cards don't show on the Rest preset (`isRestPreset`), a mobility preset (`isMobilityPreset`), or a preset named Warm-up (`isWarmupName`). Those keep the current empty line.

### While the guide runs

Once the preset has an exercise, a section that is still empty shows a slim dashed row instead of its full card: "+ Add accessory · extras at the end", "+ Add exercise · the moves you're getting better at". Warm-up keeps its current behavior (the ready warm-up card or the dashed warm-up button).

The slim rows show only until the guide is done (below). After that, empty sections hide again as they do now. They follow the same exclusions as the cards (Rest, mobility, a preset named Warm-up) and are hidden in select mode and while placing a copy (`selectMode || placingItem`). Like the cards, they need a change to the loop's skip guard at `:1269`: a section also renders when its slim row applies.

### Item editor line

Under the section tabs in `TemplateItemCard`, one grey line (`#8e8e93`, 13 px) says what the picked section means. It shows whenever the tabs do (they are hidden for group rows and `planningOnly`, `TemplateItemCard.tsx:944`), not just during the guide:

- **Warm-up:** "Easy sets to get warm, no rest between them. They stay out of your volume and effort."
- **Main:** "A move you're building. Its records show on Progress, and the ready warm-up is picked mostly for these."
- **Accessory:** "Extra work after Main, like core, grip or arms. No record cards on Progress."

These lines follow the code:
- Warm-ups drop their rest (`TemplateItemCard.tsx:950`, `templateLayout.ts:190,312`, `restTimer.ts:34`), are left out of volume (`FinishPage.tsx:364-366`) and of the effort guess (`reserve.ts:28`). They still count in the sets and time tiles, so the line doesn't say "totals".
- Record cards and the New PR card show only Main lifts (`RecordCards.tsx:38`, `newPr.ts:26`, via `mainLifts.ts`).
- Main weighs double when the ready warm-up is picked (`readyWarmups.ts:235`).

The texts live next to `SECTION_LABEL` in `src/workout/labels.ts` as `SECTION_HELP`.

### First Start

On the first preset that has at least one Main exercise, the **Start workout** button gets a coach mark from piece ② (`CoachMark`, id `firstStart`):

- Title "Ready to go". Body "Start when you're set up. Tick each set as you finish it; swipe a set left to skip it." Close: "Got it".
- Not on the Rest preset or a mobility preset: a mobility preset has Main rows (`mobilityRoutines.ts`) but its Start opens the guided timer, where the text is wrong.
- The button sits at the end of the scroll list (`[id].tsx:1403`), so the hint is ready only while the button measures fully inside the window, and closes unseen when the list scrolls (piece ② rules).
- Closing it, or tapping Start workout, marks it seen. Start's `onPress` calls `markHintSeen("firstStart")` before `router.replace`, so the unmount that follows can't drop it. That ends the guide.

### Workouts tab note

While every visible (not archived) preset other than Rest has no exercises, the Workouts tab (`app/(tabs)/presets.tsx`) shows one line above the list: "Each workout starts empty. Open one to add exercises. Rest marks a rest day on the calendar." The copy names no preset, so renamed or added presets don't make it wrong. It goes away once any preset has an exercise.

## Data

No new key. The guide is done when the piece ② hint `firstStart` is seen (`isHintSeen("firstStart")` from `src/settings/hintsSeen.ts`). "Reset hints" in Settings clears it, so the guide comes back with the other hints.

## Build order

This piece needs `CoachMark`, `useHint` and `hintsSeen` from piece ②, so ② is built first. The empty-preset cards and the item editor line don't depend on ② and can go first if needed.

## Untouched

How exercises are added, moved between sections, or copied. The ready warm-up logic and its card. The starter presets themselves (still empty, still Push, Pull, Legs and Rest). The section a new exercise lands in by default.

## Testing

- `src/workout/__tests__/labels.test.ts` (or the nearest existing test): every section has a help line.
- Component test for `SectionGuide`: renders the three headers and cards, and each button calls back with its section.
- A small pure `guideState(preset, items, guideDone)` returning `"cards" | "slim" | null`, unit tested for Rest, mobility, Warm-up-named, empty, non-empty and done.
- Component test: `TemplateItemCard` shows the line for the picked section, and it changes when the tab changes.
- Emulator, fresh install: open Pull and see the three cards; add an exercise from the Main card and see the Accessory slim row; the item editor shows its line under the tabs; Start workout shows the `firstStart` hint once; after that, the slim rows are gone. The Workouts tab note shows before the first exercise is added and not after.
