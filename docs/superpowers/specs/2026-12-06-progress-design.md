# Progress — Design

**Date:** 2026-12-06
**Roadmap:** spec 4 (`2026-12-02-roadmap.md:26`)
**Depends on:** spec 1 (workout logging), spec 2 (history import, done), spec 3 (check-ins, for sick/injured days)

## Goal

Show the athlete whether they are getting stronger and how their training is spread. Each exercise gets its records and a trend over 18 months of imported and live history. The week shows hard sets per movement pattern against the recent average, with push vs pull balance. When an exercise is ready to progress, the next workout prefills the heavier load. Results done outside a workout can be logged so they count too.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Scope | Trends and PRs, weekly volume and push/pull, auto-progression, Log result. Bodyweight and measurement trends moved to spec 8 | User chose all four Trello cards; the bodyweight card moved to spec 8 in Trello and the roadmap |
| Entry point | A new Progress tab between Calendar and Coach | Coach stays for spec 6 |
| Tab layout | Records cards and Latest feed on top, then this week's sets per pattern, push/pull, and the exercise list | User mixed mockups C (records first) and A (one scroll) |
| Hard set | Every working set: not a warm-up, not skipped | Works the same for imported Notion sets, which carry no effort tag |
| Push/pull | Push = vertical_push + horizontal_push, pull = vertical_pull + horizontal_pull. straight_arm stays out | No new field to tag on 59 exercises |
| PRs | One best per kind: heaviest added kg, most reps unassisted and unloaded, lightest band, longest hold | Easy to read; rep-per-load tables and e1RM were rejected |
| Milestones | Automatic firsts (first working set of an exercise, first set without a band) plus a "Log result" button | User expected milestones to be automatic; the button covers results outside a workout |
| Log result storage | A finished workout with `source: "log"`, no event, one exercise, one set | PRs, firsts, chart and backup reuse the workout tables. A separate table was rejected |
| Progression | Double progression: all working sets at `targetMax` → next session prefills one step up, reps back to `targetMin`. The preset is not changed | User chose "suggest a bump, you confirm" |
| Preset vs last time | Whichever is further along wins (heavier kg, lighter band); the bump goes on top | Today the preset's kg always wins (`mobile/src/workout/ghostValues.ts:22`), which would undo every bump |
| Lowering a preset | Lowering a preset's kg does not lower the prefill; undo the bump on the set instead. Deloads are spec 5's job | Follows from "further along wins"; accepted on purpose |
| Bump look | Bumped kg in green in each row and one line under the exercise header with Undo | User picked mockup C of three |
| Computation | Pure functions over one history query, nothing stored | Edits, undo, import and restore can't leave a stale PR. A stored PR table and SQL views were rejected |
| Achievements | Own spec (7), designed right after this one, fed by this spec's PR and first events | User chose a separate spec |

## 1. Screens

### 1.1 Progress tab

Top to bottom:

1. **Header** "Progress" with a "+ Log result" button on the right.
2. **Record cards:** a sideways-scrolling row with each exercise's newest PR or first, newest first: exercise name and the value in yellow, with a › chevron. Tapping one opens the exercise page.
3. **Latest:** the 4 newest PR and first events as a timeline. A yellow dot is a PR ("Weighted pull-up · +22.5 kg × 3 / Heaviest load · 2 days ago"). A purple dot is a first, with a FIRST or NO BAND badge ("Pull-up · 8 reps / First time without a band · 6 Nov"). Each row has a › and opens the exercise. "See all" opens the full list (1.3).
4. **This week · sets:** one row per pattern that has sets this week or in the 4 weeks before. Each row shows the pattern name, a bar for this week's working sets, a white tick at the average of the 4 full weeks before, and the count.
5. **Push / pull:** a two-colour bar (push orange `#FF9F0A`, pull `#64D2FF`), "15 : 22" on the right and "Push 41% · Pull 59%" below. When both are 0 it reads "No push or pull sets this week".
6. **Exercises:** a search field, then every exercise with at least one working set, ordered by last trained. Each row shows the name, "Best <headline PR> · <last trained day>", a yellow PR tag if it set a PR in the last 7 days, and a ›.

With no history at all, the tab shows one line: "Log a workout to see your progress here".

### 1.2 Exercise page (`app/progress/[exerciseId].tsx`)

- "‹ Progress" back link and the exercise name.
- **Metric toggle**, showing only the metrics that fit the exercise:
  - Added load: external-load exercises, or any exercise with a set that had added kg.
  - Reps: rep exercises.
  - Time: time exercises.
  - Band: exercises with a set that used a band (lower assistance is up).
  - Volume: always, as working sets per week, without log entries (like 2.4).
- **Chart** (`react-native-svg`): one point per session, the session's best set for the metric. Yellow dots mark PRs, a purple flag marks a first or a Log result entry, and a red dashed line with "sick" or "injured" marks the start of each run of sick or injured days. The x-axis is time, covering all history.
- **PR grid:** the PR kinds that apply, plus "Last time" (the latest session's sets, not counting log entries). The heaviest-load card is yellow when it is the newest PR.
- **History:** sessions newest first: date, the sets in `formatSet` form, and an app / notion / log tag. Holding a log row offers "Delete result", and while a log row is listed the History label reads "Hold a log row to delete it" on the right. Deleting an exercise's only result goes back to the tab.

### 1.3 Latest, all (`app/progress/latest.tsx`)

The full PR and first timeline, newest first, grouped by month. Rows look like the tab's Latest rows and open the exercise.

### 1.4 Log result sheet

- Title "Log result".
- **Exercise** row (opens `ExercisePicker`, without `duration`-kind exercises) and **Date** row (default today, no future dates).
- A big stepper for reps or seconds, depending on the exercise's kind. A per-side exercise logs one value for both sides.
- "+ Added kg" and "+ Band" buttons that open the existing kg picker and band picker. Both are optional, and they can't be combined, the same as in a routine.
- An optional note.
- "Save result" stores it (section 3.1). It then counts toward PRs and firsts and appears as a purple flag on the chart.

### 1.5 Bump in the workout (`ExerciseCard`)

When the bump applies (section 2.5), the prefilled rows show the bumped kg, band or seconds in green (`#30D158`). One line under the exercise header reads "▲ +2.5 kg — you hit 10, 10, 10 last time" (band: "▲ Lighter band — …", hold: "▲ +5 s — …"; rows that stepped up in different ways name each change: "▲ Lighter band, +2.5 kg — …") with a blue Undo. Undo returns the rows to the starting value (2.5) for this workout and hides the line.

## 2. Rules

### 2.1 Working set and the set's values

- A working set is a `workout_set` with `warmup = false` and `skipped = false`, in a workout with `status = "finished"`.
- Only `kind = "full"` segments count toward PR values. A set's value per metric is its best full segment.
- Per-side sets: the weaker of left and right counts.
- Added kg is the segment's `loadKg` when greater than 0.
- A band's assistance is its `assistKg`. When that is null, it falls back to the strength level light = 1, medium = 2, heavy = 3, extra_heavy = 4, ranked below any band with a known `assistKg`. A segment with several bands has the sum of their assistance.

### 2.2 PRs

For each exercise, walking workouts in time order, a session (the exercise's sets in one workout) is judged against the bests of earlier sessions only, not against its own sets. It is a PR when one of its sets beats those bests on one of these, and it shows one event per exercise: its best set for the headline kind:

| PR | Applies to | Beat means |
|---|---|---|
| Heaviest load | sets with added kg and ≥ 1 rep or second | higher kg |
| Most reps | rep sets with no band and no added kg | more reps |
| Lightest band | band sets with ≥ 1 rep | less assistance. A no-band set of an exercise that had band sets ends this PR ("No band since <date>") and counts as a NO BAND first (2.3) |
| Longest hold | time sets with no band and no added kg | more seconds |

The first set of each kind is not a PR, because there is nothing to beat; it is covered by firsts. A session can be a PR on several kinds, and it shows as one event with the headline kind (in table order).

### 2.3 Firsts

- **FIRST:** an exercise's first working set ever.
- **NO BAND:** the first set without a band of an exercise whose earlier sets all used one.
- Firsts dated within 14 days of the oldest finished workout whose source is not log are not shown. They mark when logging started, not when the move was first done.

### 2.4 Weekly sets and push/pull

- Weeks run Monday to Sunday in local time.
- Each working set counts 1 toward its exercise's `pattern`. Log-source workouts don't count.
- The tick is the mean of the 4 full weeks before the current one, counting weeks with 0 sets.
- Push and pull are the sums in the Decisions table.

### 2.5 Progression bump

- **Last entry:** the entry `pickLastEntry` returns (`mobile/src/workout/ghostValues.ts:11`), from history without log-source workouts.
- **Trigger:** the last entry's workout_exercise had a `targetMax`, it logged at least as many working sets as its `plannedSets`, and every working set reached `targetMax` (reps, or seconds for time exercises). Notion entries have no targets, so they never trigger.
- **Starting value per row:** the preset's value or last time's, whichever is further along (heavier added kg, less band assistance). This replaces "the routine's kg replaces each set's starting kg" in `ghostSets`. The comparison only happens when both are the same kind. When the preset plans a band and last time used kg, or the other way round, the existing rule stays and the preset's kind wins (`mobile/src/workout/ghostValues.ts:41`).
- **Step:** each row steps by its own kind, so a routine with a band on set 1 and kg on sets 2–3 gets a lighter band on set 1 and more kg on sets 2–3. A row that can't step up stays as it is.
  - added kg: + the exercise's `loadStepKg`, or 1 when null, as in the set editor
  - band, one band on the row: the next band with less assistance among the user's bands, or no band after the lightest
  - band, several bands on the row: drop the band with the least assistance
  - time: + `timeStepSec`, or 5 when null
  - a rep row with no kg and no band gets no bump; when no row can step up, there is no bump
- **Reps:** a bumped rep row prefills `targetMin`.
- **Data the trigger needs:** `HistoryEntry` (`mobile/src/workout/types.ts`) and the `loadHistory` select get the entry's `targetMax` and `plannedSets`.
- **Undo** sets `workout_exercise.bumpUndone = true`. The rows go back to the starting value and stay that way after an app restart.

## 3. Data

### 3.1 Log result

- `WorkoutSource` (`mobile/src/workout/source.ts:6`) gains `"log"`.
- Saving a result inserts:
  - a `workout`: `eventId` null, `presetId` null, `status` "finished", and `startedAt` = `finishedAt` = the chosen date at 12:00 local
  - one `workout_exercise` with status "added" and `plannedSets` 0
  - one `workout_set` and its segment
- Deleting a result deletes all three rows.
- A result never sets `bodyweightKg`, so the bodyweight prefill (`mobile/src/db/workoutSession.ts:277`) skips it.
- New code identifies a result by `source = "log"`, never by a null `eventId`. Deleting an event already nulls its workout's `eventId` (`mobile/src/db/events.ts:11`).
- The calendar's queries already require an `eventId` (`mobile/src/db/workouts.ts:36`). Any other query over finished workouts that assumes an event must be checked, and the plan lists them.
- `loadHistory` (`mobile/src/db/workoutSession.ts:207`) skips `source = "log"`, so a result never becomes "last time".

### 3.2 Schema

- New column `workout_exercise.bumpUndone` (boolean, default false), with a migration.
- It rides along in backups and snapshot uploads, because they copy every column (`mobile/src/sync/localSnapshot.ts:35`). `parseWorkoutExercise` (`mobile/src/backup/backup.ts:249`) defaults it to false when it is missing. Backups stay version 3. The API stores the snapshot body as opaque JSON, so it needs no change.

## 4. Code units

| Unit | Does |
|---|---|
| `src/db/progressHistory.ts` | One query for all working sets in finished workouts (exercise id, name, pattern, kind, perSide, date, source, segments with bands), plus the dates of sick and injured outcomes |
| `src/workout/progress/records.ts` | PR and first events in time order, the current PRs per exercise, the 14-day hide |
| `src/workout/progress/weeklyVolume.ts` | Sets per pattern per week, the 4-week average, push/pull |
| `src/workout/progression.ts` | Starting value (further along wins), trigger, step, reason line |
| `src/workout/ghostValues.ts` | Uses `progression.ts` for starting values and the bump |
| `src/db/workoutSession.ts`, `src/workout/types.ts` | `loadHistory` skips log workouts and returns `targetMax` and `plannedSets`. Saving and deleting a result. Setting `bumpUndone` |
| `src/db/schema.ts`, a new `src/drizzle/` migration, `src/backup/backup.ts` | `bumpUndone` column, the parser default |
| `app/(tabs)/_layout.tsx` | Tab order: Calendar, Progress, Coach, Presets |
| `src/hooks/useProgress.ts` | Loads history when the tab or exercise page gains focus and runs the pure functions |
| `app/(tabs)/progress.tsx`, `app/progress/[exerciseId].tsx`, `app/progress/latest.tsx` | Screens 1.1–1.3 |
| `src/components/progress/` | RecordCards, LatestFeed, WeekVolumeCard, BalanceBar, ExerciseList, ProgressChart, LogResultSheet |
| `src/components/ui/ChalkTabBar.tsx` | Label and icon (`trending-up-outline`) for the Progress tab |
| `src/components/workout/ExerciseCard.tsx` | Green bumped value and the "▲ … Undo" line |

## 5. Testing

- **Jest (test-first) for the pure modules:**
  - `records`: each PR kind, multi-band assistance sums, the first set not being a PR, per-side weaker side, partial and negative segments ignored, FIRST and NO BAND, the 14-day hide, log entries counting.
  - `weeklyVolume`: Monday weeks, the 4-week average with zero weeks and without the current week, straight_arm out of push/pull, log entries not counting.
  - `progression`: further along wins both ways, the preset's kind winning on a kg/band mismatch, kg / single-band / multi-band / time steps, no bump when one set missed `targetMax`, no bump without targets, no bump for plain bodyweight reps, each row stepping by its own kind, reps reset to `targetMin`, Undo.
  - `ghostValues`: the existing tests updated to the new starting-value rule.
- **DB tests:** a log-source workout is skipped by `loadHistory` and has no calendar event. Deleting a result removes its rows.
- **On the phone over adb (Galaxy S25 Ultra), by Claude:**
  - Open the Progress tab with the imported history and check the cards, Latest and the week card.
  - Open an exercise from a card, a Latest row and the list.
  - Log a result, see it on the chart, then delete it.
  - Start a preset whose last session hit `targetMax`, check the green bump, undo it, and restart the app to check it stays undone.
- `tsc` and the full Jest run pass.

## Out of scope

Achievements (spec 7, designed next), bodyweight and measurement trends (spec 8), guardrail warnings on volume jumps (spec 5), moving to a harder progression exercise (`exercise.progressions`), e1RM, rep-per-load tables, and writing bumps into presets.
