# Goal progress: Goals card and calendar goal pills (roadmap 29, piece 1)

**Status:** Designed with the user on 2026-12-28, not built. Pictures picked: the Goals card on the Progress tab (A),
the goal pill on calendar sessions (C), "now" as the last 4 weeks with best ever in grey (option 4), and pills on
done sessions too (b).

## Problem

A user can set number goals ("+20 kg × 5", "12 reps", "20 s") and Plans ("15 → 20 kg, +1 kg every 4 weeks"), but
their progress only shows in two places: the goal's badge on the achievements page (`GoalSheet.tsx:56`, "Best now:
+20 kg · 67%") and, during a workout, the set rows' goal bar and the Plan banner (`ExerciseCard.tsx:519`,
`TendonPlanBanner`). Nothing shows every goal at once, how often it is trained, or which sessions this week work on
it.

## Decision

- **A · Goals card** on the Progress tab, listing every goal with a progress line.
- **C · Goal pill** on calendar sessions: which goal a coming session works on, and what a done session gained.
- The workout needs nothing new: the goal bar and the Plan banner already cover it.

## Design

### What counts as a goal

- **Number goals:** rows of `goal` with `archivedAt` null (`mobile/src/db/goals.ts:9`, `loadGoals`). Metric `load`,
  `reps`, `hold` or `no_band`, read through `goalSpec`, `goalTarget` and `bestFor`
  (`mobile/src/achievements/goals.ts`).
- **Plans:** active rows of `load_plan` (`mobile/src/db/loadPlans.ts:47`, `loadActivePlans`). The target is
  `targetKg`.
- Plans that reached their target in the last 7 days (`loadReachedPlans`) and number goals met in the last 7 days
  also show, marked reached (see below).

One pure module, `mobile/src/workout/goalProgress.ts`, turns goals, plans and sets into rows; the card and the pills
read only its output.

```ts
type GoalRow = {
  key: string;               // "goal-<id>" (the badge id, `achievements/goals.ts:206`) or "plan-<id>"
  exerciseId: string;
  name: string;              // the exercise's name
  kind: "goal" | "plan";
  target: string;            // "+20 kg × 5", "12 reps", "20 s", "8 reps, no band", "+20 kg" (plan)
  now: string | null;        // null: no set in the last 4 weeks
  nowValue: number | null;   // same unit as the target, for the bar
  best: { text: string; value: number; date: Date } | null; // only when best > now
  targetValue: number;
  fraction: number;          // nowValue / targetValue, 0–1
  weeks: boolean[];          // 4 Monday weeks ending with this one, oldest first: trained that exercise
  reachedAt: Date | null;
};
```

### "Now" and best ever

- **Number goal, now:** `bestFor` over the exercise's sets of the **last 28 days** (today included).
- **Number goal, best ever:** `bestFor` over all its sets, with the date of the set that set it. Shown only when it
  is above now.
- **Plan, now:** the plan's `loadKg` (its current step). **Plan, best ever:** the Plan sheet's best set
  (`bestSetEver`, by estimated max, so +25 kg × 6 beats +30 kg × 1), as "+25 kg × 6", shown only when its kg is
  above `loadKg`. Both screens show one number.
- **The badge page** of a goal not yet met shows, under its "0 / 24 kg", "Your best: 23 kg · sets from 18 Dec
  count" when the best set came before the goal was made: the badge doesn't count it, the card's now does.
- Text uses the goal's own format, as the badge does (`goals.ts:122`): "+10 kg × 5" for a load goal on a bodyweight
  exercise, "60 kg × 5" on an external one, "8 reps", "45 s", and for `no_band` (value in reps or seconds, target in
  `minReps`, `goals.ts:60`) "8 reps, no band" or "20 s, no band". Plans use the same kg style: "+12.5 kg" on a
  bodyweight exercise, "12.5 kg" on an external one.
- The best-ever date is the full date with year: "5 Oct 2026".
- Sets come from `useProgress` (`app/(tabs)/progress.tsx:35`), which the Progress tab already loads with exercises
  and bands; the hook doesn't load sets again.

### A · Goals card

Placed on the Progress tab under `BodyweightRow` and above the Watch out card (`app/(tabs)/progress.tsx:266`).
Title "GOALS · 3", uppercase like the tab's other labels ("WATCH OUT · 9"). Each row:

- The exercise name.
- "now **+10 kg × 5** · goal +20 kg × 5" (now in the record yellow `#ffd60a`).
- In grey, only when best ever is above now: "best ever +15 kg × 5 · 5 Oct 2026".
- A bar filled to `fraction`, with a grey tick at the best ever's place when it shows.
- Four small squares for 4 Monday weeks ending with this one (the app's weeks, `utils/week.ts`), green where the
  exercise has a working set that week, and the text "3 of the last 4 weeks", "every week for 4 weeks" or "not in
  the last 4 weeks". This week counts as trained once it has a set.
- **No set in 4 weeks:** "now: none in 4 weeks", the bar empty, best ever still shown.
- **Reached:** a ✓ and "Reached 5 Jan 2027 · +20 kg × 5" (the goal) in place of the now line, for 7 days after the day it was reached; then
  the row leaves the card (the badge stays in achievements). A number goal's reached day is the day of the first set
  that met it (`goalMet`), counting only sets from the goal's `createdAt` day on, as the badge does
  (`evaluate.ts:266`); a plan's is its `reached` event's date.
- **Order:** reached first, then the highest `fraction`, then by name.
- **Tap:** a number goal opens its achievement page, `/achievements/goal-<id>` (`app/achievements/[id].tsx:94`); a
  plan opens `TendonPlanSheet` for its exercise, filled the way `TendonPlanBlock.tsx:138` fills it. A reached plan
  is archived, so its sheet would offer a new plan: its row opens the exercise's progress page instead.
- **+ Goal** at the card's top right opens the achievements `GoalSheet` (`src/components/achievements/GoalSheet.tsx`).
  A different `GoalSheet` (volume goals, `src/components/progress/GoalSheet.tsx`) exists: import the achievements
  one by its full path.
- **No goals:** the card is one row, "Set a goal", that opens the same sheet.

### C · Goal pill on calendar sessions

Shown on a session card in the calendar's week view (`src/components/calendar/week/WeekEventCard.tsx`, rendered from
`WeekPage.tsx:179`), under its subline. The month view's small pill (`CalendarEvent.tsx`) gets nothing.

- **Still to come** (today's not started, and later): when the session's routine (`resolveEventPreset`) has an item
  whose exercise has a goal row, the pill shows 🎯 "Wall HSPU 8 → 12": the exercise's name (cut with an ellipsis
  when long), now → target. No now: "Wall HSPU → 12".
- **Done:** when the session's workout logged a set that beat that goal's "now" from before the workout (the
  28-day best ending the day before), a green ▲ pill shows the new value: "▲ Pull-up +12.5 kg × 5". With no now
  before it, any set that has a value counts: "▲ Pull-up first +10 kg × 5". Only sets that count for the
  goal (`countsForGoal`, as the badge does): a goal made mid-workout counts that workout's later sets. For a plan: the workout on the day of one of its `stepped` or `reached` events (with two that
  day, the one that has the exercise, else the one finished last), and the pill
  shows the new step: "▲ Pull-up +12.5 kg". Plan events are read for every plan, archived ones included, with a new
  query next to `loadPlanEvents` (`loadPlans.ts:75`, which reads one exercise), so older done sessions keep their
  pill.
- **More than one goal:** the one with the highest `fraction` (for done sessions: the biggest gain over its old
  now, as a share of the target), plus a grey "+1", "+2".
- Not on drafts, rest days, trips or missed sessions.

### Data flow

- **Progress tab:** `useGoalProgress(progressData)` (new hook) loads goals, active and recently reached plans, and
  takes sets, exercises and bands from `useProgress`. It returns `GoalRow[]`, and reloads when data changes, as the
  other Progress hooks do.
- **Calendar:** per-event data for the week view loads in `WeekPager.tsx:84` on `[workoutStatus, dataVersion]` and
  goes down as maps keyed by event id (`WeekPager.tsx:155`). A `goalPills: Map<eventId, GoalPill>` loads the same
  way: goals, plans, all plan events and the sets of exercises with a goal (`loadProgressSets`,
  `db/progressHistory.ts:21`), matched to events through
  `workouts.eventId` (`workoutSession.ts:164`) for done sessions and `resolveEventPreset` for coming ones. The pure
  `goalProgress.ts` builds both the rows and the pills.
- No new tables or columns, no backup change, no API change.

### Testing

- Unit tests for `goalProgress.ts`: now over 28 days vs. best ever; best ever hidden when now ≥ it; no set in 4
  weeks; the 4 week squares across a week edge; reached shown for 7 days then dropped; order; plan rows (now =
  `loadKg`, reached from events); per-workout gains for goals and plans; the pill's pick with several goals.
- Emulator check: the Goals card with the dev data's Calf raise goal and Pull-up plan, tapping both rows, + Goal, and
  a pill on a coming Pull session.

## Not in this spec

- The missed-day note ("leave it skipped, don't cram it in"): roadmap 29, its own spec.
- Drafts from goals: roadmap 29, its own spec.
- Changing the workout's goal bar or Plan banner.
