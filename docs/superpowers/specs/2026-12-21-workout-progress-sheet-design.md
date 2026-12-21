# Exercise progress during a workout: design

Date: 2026-12-21. Status: approved design (option C, picked from three pictures). Not built yet.

## Why

Mid-workout, the user wants to see how an exercise has gone over the last weeks before doing it,
for example Straight-arm raise: what they did last time, whether it's going up, and the chart. Today
that means leaving the workout for Progress → the exercise. The name's "›" only opens the info
sheet (how-to and benefits).

## The button

- On a workout's exercise card, a chart button sits in the header row, left of ⋯. It's 28px with a
  `#3a3a39` rounded-8 background and a new one-colour `chart` icon drawn into
  `components/ui/Icon.tsx` (follow the icon rules; no emoji).
- `accessibilityLabel`: "{name} progress".
- It shows only when the exercise has at least one earlier logged session. It also shows on
  superset lanes, once that layout lands (`2026-12-21-superset-lanes-design.md`).

## The sheet

A half-height `Sheet` over the workout. The workout stays underneath, and the rest timer keeps
running.

1. **Header:**
   - The exercise name, 17px semibold.
   - On the right, "Full page ›" in `#a1a1a6`. It closes the sheet and pushes
     `/progress/[exerciseId]`, today's screen, so back returns to the workout.
2. **Best line:**
   - "Best" in `#a1a1a6`, then the best result (`bestText`, e.g. "12 reps · 2.5 kg").
   - On the right, "PR {date}" from the latest PR.
3. **Metric chips:** `MetricChips` with `metricsFor(exercise, sets)`, the same choices as the progress
   screen, plus a small range chip on the right (`getChartRange` / `setChartRange`, shared with the
   progress screen).
4. **Chart: a bar per week**, as in the picture.
   - Each bar is that week's best value for the picked metric, and the newest week is full
     `#0A84FF`.
   - With a routine target (e.g. 6–12 reps) and the reps metric, a dashed green `#30D158` line marks
     the top of the goal, labelled "goal 12".
   - Weeks with no session have no bar.
   - Height is about 110px.
   - This is a new small component (`WeeklyBars`), not `ProgressChart`, which draws lines. It is
     built from `sessionPoints` grouped by Monday.
5. **Sessions:**
   - The first row is "Today". It shows today's logged sets, or "—", with "last: {last session's
     result}" on the right in `#a1a1a6`.
   - Below it come the last 3 sessions: date ("16 Dec"), the sets as the progress screen writes them
     (`formatSetParts` / `readoutSet`), and the change against the session before (`vsPrevious`), in
     green when up, `#a1a1a6` "±0" when the same, and orange when down.
   - Tapping a session row does nothing here. The full page is one tap away.

## Data

- Read through `useProgress`, the same cached data the Progress tab uses (`cachedUntilChange`), so
  opening the sheet costs no new query. Filter the sets to the exercise.
- Today's workout counts once it has logged sets.
- Logged results (`source === "log"`) appear as they do on the progress screen.

## Code

- New: `components/progress/ExerciseProgressSheet.tsx` and `components/progress/WeeklyBars.tsx`, a
  pure helper for the weekly bars (`weeklyBest(points, metric)`) with tests, and the `chart` icon.
- Changed: `components/workout/ExerciseCard.tsx`, which gets the button and an `onProgress(we)`
  handler, and `app/workout/[id].tsx`, which holds the sheet's state (like `infoFor`).
- **Wait for the other session:** another session has uncommitted changes in both of those files.
  Build this after it commits, together with or after the superset lanes.
- The `P` text component's `text-text` beats `text-[#hex]` classes, so set text colours with
  `style={{ color }}`.

## Out of scope

- Editing or deleting results from the sheet (the full page does that).
- Ladder cards, illness marks and the "No PR in n weeks" line (full page only).

## Testing

- Unit tests:
  - `weeklyBest`: one bar per week with sessions, the best value per week, gaps left empty;
  - the change sign and colour choice.
- Emulator check on a copied dev db (not signed in, so nothing syncs):
  - start Push and open Straight-arm raise's chart button;
  - check the bars, the goal line, the last 3 sessions and Today;
  - "Full page ›" opens the progress screen, and back returns to the workout with the rest timer
    still running.
