# Plain words and findable features (roadmap 9, piece ⑤)

## Why

A second persona review, on 2026-12-29, read the app as three people: a gym goer, someone who mainly wants a balanced week, and a user a few weeks in. It found two kinds of problem:

- **Wording.** Labels that use jargon, or that use one word for different things.
- **Hidden features.** Things that exist but are hard to find.

None of these needs a new feature. Each fix is a change of text, a line of help, or a small entry point.

The file references come from that review. The plan checks each one against the code, and any that turn out wrong are fixed here first.

## Wording

1. **"Goal" means three things on the Progress tab.**
   - The training goal chip "Goal: Balanced ›" (`WeekVolumeCard.tsx:207-222`) becomes **"Training for: Balanced ›"**.
   - Its sheet title becomes "What are you training for?", which matches the onboarding question in piece ①.
   - The GOALS card (`GoalsCard.tsx`) keeps its name.
   - In the exercise menu, "Kg goal" / "Work up to a kg goal" (`ExerciseMenuSheet.tsx:739-740`) becomes **"Kg plan"** / "Plan a steady kg increase". That matches the workout card's "Plan" chip (`ExerciseCard.tsx:1429`).
2. **Focus / Normal / Maintain are never explained** (`GoalSheet.tsx:24-28, 101-115`, `ModeSheet.tsx:11-13`).
   - Each pattern row shows its weekly range for the picked mode, e.g. "6–10 sets a week". The range comes from `WEEK_TARGET` and the mode rule in `patternModes.ts`, not from hard-coded text.
   - One line under the switches: "Focus adds sets, Maintain keeps just enough to hold your strength."
3. **"Deload" is jargon.**
   - The page heading (`deload.ts:53`) becomes "Lighter week".
   - The buttons "Make this week a deload" / "Deload instead" (`copy.ts:158`, `:177`) become "Make this a lighter week" / "Lighter week instead".
   - The status line "Deload until 15 Dec" (`WarningTopCard.tsx:18`) becomes "Lighter week until 15 Dec".
   - The page says what a lighter week does: "Half the sets, same exercises" (`applyFix.ts:60`).
4. **"1RM ≈ +36 kg"** (`RecordCards.tsx:95`) becomes **"Max for 1 rep ≈ +36 kg"**.
5. **"Readiness 2, 1, 2 over your last 3 workouts"** (`empty.ts:21-22`) shows the words the user picked: "Tired, Wrecked, Tired". The labels come from `readiness.ts`.
6. **The "RPE saved" toast** (`app/workout/[id].tsx:2955`, `:2968`) becomes **"Effort saved"**.
7. **"Light version offers"** in Settings (`settings.tsx:297-298`). The same switch also gates the travel-day and busy-day ideas (`lightOfferNotifications.ts:104, 158`), so the subtitle becomes: "A shorter version when a planned workout hasn't started, and ideas on travel or busy days".
8. **Two different streaks.** The Progress streak counts weeks with 2+ workouts (`StreakCard.tsx:212`). The "N-week streak" badge counts weeks with no planned day missed (`catalogue.ts:242-243`). The badge is renamed **"N weeks on plan"**, with the description "Every planned session done, N weeks in a row".
9. **Week vs last 7 days.**
   - The week card counts Monday to Sunday (`weeklyVolume.ts`).
   - The Next workout card counts the last 7 days (`nextWorkout.ts:26, 281`). Its count line ends with "· last 7 days", so the two numbers aren't read as the same thing.
10. **Runs and other cardio don't count toward the ranges** (`patternModes.ts:22`). The "Legs / running" goal option gets the description "Leg sets get more room. Runs themselves aren't counted".
11. **Away days don't lower the weekly ranges.** The away caption (`trip.ts:48-54`) adds "Weekly ranges stay the same".

## The missed-session note and the nudge

The missed-session note (`MissedDayNote.tsx`) says to leave a missed session skipped and not squeeze it into the rest of the week. The next-workout nudge can still say "Pull is behind" the next free day, which contradicts it.

- **Nudge change:** while this week (Monday to Sunday) has a missed planned session, the nudge leaves out that session's family. This covers `loadNextNudge`, the banner and the notification. The Progress card's Next workout follows the same rule.
- **Copy change:** the note's "Leave it skipped" reads like a button, but only ✕ is tappable. The line becomes "It's fine to leave it skipped".

## Hard to find

1. **Adding a session.** The calendar has no + button. An empty day is a hairline that only opens the add sheet when tapped (`WeekPage.tsx:158-164, 227-231`). Empty day rows in the week view show a faint "+ Add" (`#636366`) that opens the same sheet.
2. **Away and Busy.** Their toggles only show after "Type your own…" has text (`AddView.tsx:265-275`). The toggles always show under the field. Its placeholder becomes "Type your own… e.g. Run, Trip".
3. **Next week's drafts.** They show only on next week's page, Friday to Sunday (`nextWeekDraft.ts:27-41`). On those days, this week's page ends with a row "Next week is drafted →" that pages to next week. The row shows only when drafts exist.
4. **Body measurements.** They are reachable only through "+" on the Bodyweight row, then "Measure body" (`WeighInSheet.tsx:186-194`). The Bodyweight row gets a "Measure" link that opens the measure screen.

## Untouched

- Every rule, threshold and number. Only the nudge's family choice changes, and only after a missed session.
- The badge's own criteria.
- The light-version logic.
- Weekly ranges. Ranges for gym goers are roadmap item 36.

## Testing

- Unit tests where logic changes:
  - the nudge leaves out the missed family this week, and includes it again next week;
  - the readiness words in the "Running on empty" reason;
  - the mode ranges shown on each pattern row.
- Existing tests that assert the old strings are updated.
- On the emulator:
  - the Progress tab chip and sheet;
  - a deload warning page;
  - the empty-day "+ Add";
  - Away and Busy without typing;
  - the drafts row on a Friday (move the date if needed);
  - the Measure link.
