# Progress Tab Redesign — Design

**Date:** 2026-12-16
**Builds on:** spec 4 (`2026-12-06-progress-design.md`), spec 8 (`2026-12-02-body-measurements-design.md`), guardrails (`2026-12-08-guardrails-design.md`), body log (`2026-12-09-body-log-design.md`), achievements (`2026-12-06-achievements-design.md`)

## Goal

The Progress tab stacks 11 sections (`mobile/app/(tabs)/progress.tsx:92-131,160-169`) and the most important news gets lost among them. The bodyweight card alone is the tallest card on the first screen. This redesign shrinks bodyweight to one row, merges overlapping sections (11 → 7), puts main-lift PRs first, celebrates a new main-lift PR, and moves "Log result" to where its meaning is clear.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Scope | The whole tab in one spec | User chose it over bodyweight-only |
| Bodyweight on the tab | One row: latest weight, change since the last weigh-in, weekly trend line, a graph icon button and a blue + button | User asked for "just a number"; mockup frame 1 approved |
| + button | Opens the weigh-in sheet, which gains a "Measure body" button under "Save weight" | User asked for "enter bodyweight or a button to measure"; frame 2 approved |
| Graph icon | New two-tone icon `graph` (grey axes, blue rising line), option A of three | User picked A |
| Measurement sites | Leave the tab; they live on the weight screen | User chose "into the graph screen" |
| Weight screen | Today's `/measurements` overview gains a chart at the top with a range row; it replaces the old "Bodyweight" summary row | Frame 3 approved; the overview already lists spots and sessions; a Weigh-ins section is added |
| Weight ranges | 1M · 3M · 6M · 1Y · 3Y · All, the weight chart only. The exercise chart keeps 1M · 2M · 6M · 1Y · All | Claude recommended 3M over 2M (a cut or bulk phase); user said "seems good otherwise" and did not object |
| Tab layout | Layout A: one scroll, sections merged | User picked A of A/B/C |
| Watch out + Body | One "Watch out" card: guardrail warnings, then body spots | Both are about pain and overload |
| Latest | Leaves the tab; reachable from Records' "See all" (the existing `app/progress/latest.tsx`) | Records and Latest showed the same events |
| Training by year | Leaves the tab for its own screen; the streak card links to it | It is the tallest section (~640 px, `PLACEHOLDER_HEIGHTS` at `progress.tsx:196`) |
| Push / pull | Joins the week sets card, following the week shown | Same subject, one card |
| Records | Main lifts only on the tab; every exercise on "See all" | User: "most important is the main lifts… pancake folds I don't care" |
| Main lift | An exercise whose newest app workout had it in the `main` section | Every workout exercise already stores `warmup` / `main` / `accessory` (`mobile/src/db/schema.ts:139`); no new tagging |
| New-PR alert | A yellow dot on the Progress tab icon, and a "New PR" card at the top of the tab | User picked the card (option 1) over a full-screen pop |
| Log result | Leaves the tab header; becomes "+ Add a result from outside a workout" on the exercise page, with that exercise picked | User: "Log result is not really clear"; approved moving it |

## 1. Screens

### 1.1 Progress tab, top to bottom

1. **Header:** "Progress". No button.
2. **New PR card** (section 1.4), only while there is one to show.
3. **Bodyweight row** (1.2).
4. **Watch out · N** (1.5), only when it has rows.
5. **Records · main lifts** with "See all ›" on the label row. The existing sideways cards (`RecordCards`), limited to main lifts (rule 2.1). A record from the PR card's workout gets a yellow outline. With no main-lift records the row is hidden and the label keeps "See all ›" only if any event exists. "See all" opens `app/progress/latest.tsx`, which keeps listing every exercise's events.
6. **Streak card** (`StreakCard`) with a new last row "Training by year ›" that opens 1.6. Tapping the record still jumps to the record run, now by opening 1.6 focused on that run.
7. **This week · sets** (`WeekVolumeCard`) with the push / pull bar as its last part, under a divider. The bar counts the week the card shows, so paging back pages it too. "No push or pull sets that week" when both are 0.
8. **Achievements** row (`ProgressTabCard`), unchanged.
9. **Exercises** (`ExerciseList`), unchanged.

The tab with no sets at all shows the bodyweight row, the "Log a workout to see your progress here" line and Watch out, as today.

### 1.2 Bodyweight row

One card, `rounded-[18px] bg-[#222221]`:

- Left: "Bodyweight · <day and time>" (12.5 px grey, with the existing "afternoon" tag when it applies), then the weight (28 px semibold) with "kg" and the change since the previous weigh-in in `changeColor`, then today's trend line from `trendSummary` ("7-day avg 84.6 · −0.4/week") when there is one. No new copy.
- Right: a 40 × 40 neutral button with the `graph` icon (opens 1.3) and a 40 × 40 blue button with `add` (opens 1.2.1).
- With no weigh-ins: "No weigh-ins yet" on the left; both buttons stay.

Everything else in today's `MeasureCard` (both pill buttons, site rows, "last measured", "measure due") leaves the tab.

#### 1.2.1 + sheet

Today's `WeighInSheet`. Only when logging a new weigh-in (no `id`; the sheet is also the edit sheet), it adds under "Save weight": a grey "or", a neutral full-width "Measure body" button that closes the sheet and opens `/measure`, and under it the due line from `dueLabel` in blue when measuring is due, else "Last measured <date>" from `lastMeasured` in grey, else nothing. The sheet reads the sessions with `loadSessions()` once on open, as it already does with `loadLatestWeighIn()`.

### 1.3 Weight screen (`app/measurements.tsx`, overview)

The graph icon opens `/measurements` with no params. The overview's top changes; the rest stays:

1. Header "Bodyweight" for the overview too (today the overview is titled "Measurements"; `view: "weight"` already says "Bodyweight").
2. The latest weight (34 px) with the change over the chosen range: "−6.8 kg since Mar 2024" (`changeColor`).
3. **Range row:** 1M · 3M · 6M · 1Y · 3Y · All. A range with no weigh-ins in it is greyed out, like the exercise chart. The pick is remembered in its own key, `progress.weightRange`, defaulting to All.
4. **Chart:** every weigh-in as a faint blue dot, the 7-day average as a blue line, a dot on its newest end, kg grid lines on the left, dates below. Holding shows the day's readout (date, kg, "afternoon" when it applies), like the exercise chart's hold readout.
5. "● weigh-in ━ 7-day average" legend line.
6. **Measurements** (was "Spots"): today's site rows, with a blue "Measure" link on the label row opening `/measure`. Under them, the "Last measured" / due line moves here from `MeasureCard` (`MeasureCard.tsx:168-182`).
7. **Sessions** as today.
8. **Weigh-ins** (new section): the 5 newest weigh-ins (day and time, kg, "afternoon" tag), each opening today's edit sheet (`Overview` keeps its own `editing` state, like the `WeighIns` list does), then "All N weigh-ins ›" opening today's `view: "weight"` list, where edit and delete stay as they are.

The old "Bodyweight · N weigh-ins" row (`measurements.tsx:77`) and the "weight and waist" sentence are dropped; the chart and the new Weigh-ins section cover both.

### 1.4 New PR card and tab dot

- **Dot:** a 12 px yellow (`#FFD60A`) dot on the Progress tab icon in `ChalkTabBar` while there is an unseen main-lift PR (rule 2.2). It clears when the Progress tab gains focus.
- **Card:** at the top of the tab, a card with a dark-yellow gradient and a thin yellow border:
  - "🏆 NEW PR" (yellow, 13 px, tracked) and a ✕ on the right.
  - The exercise name (17 px semibold), the PR value in yellow (30 px bold, `eventValue` text such as "+25 kg × 3"), and "was <previous best> · <how long ago>" in grey, from the event's `prev` (2.4). A `no_band` PR reads "was <previous lightest band>". With no previous best of that kind, the third line is left out.
  - Several main-lift PRs from the same workout: one block per exercise, newest first, at most 3, then "+N more" which opens Latest.
  - Tapping a block opens the exercise page.
- The card shows the PRs of the newest workout that set a main-lift PR, until ✕ is pressed or a later finished workout exists. Seeing the tab does not hide the card; only the dot clears.

### 1.5 Watch out · N

One card. First today's `WatchOutCard` rows (guardrail warnings, most severe first), then today's `BodyCard` rows (spots felt in the last 8 weeks, with "still there" and the mini chart), under the same dividers. N counts both. Each row opens what it opens today.

### 1.6 Training by year (`app/progress/year.tsx`)

A new screen: `ScreenHeader` "Training by year" and today's `TrainingDaysCard`, unchanged, in a `ScrollView`. Params `from` / `to` (optional) focus a run: the screen builds the `HeatFocus` with `at: Date.now()` when it mounts (the card ignores a focus older than 1.5 s, `TrainingDaysCard.tsx:194`) and scrolls to the run's year through `onReveal`, as the tab does today.

### 1.7 Exercise page (`app/progress/[exerciseId].tsx`)

Under the chart, a full-width neutral button with a dashed border: "+ Add a result from outside a workout", and under it in grey: "A max test at the park counts for PRs and shows as a purple flag". It opens `LogResultSheet` with the exercise already picked; the exercise row stays changeable. It shows only for exercises the sheet accepts today (`kind` reps or time). Saving reloads the page.

## 2. Rules

### 2.1 Main lift

- An exercise is a main lift when, among finished workouts with `source = "app"`, the newest one containing it has its `workout_exercise.section = "main"`.
- Exercises that appear only in Notion, calendar or log workouts are not main lifts. Notion rows were imported without sections and default to `main`, so their section can't be trusted.
- Computed as a pure function over the sets the tab already loads; `loadProgressSets` adds `section` to its select. Warm-up section sets are already excluded there (`mobile/src/db/progressHistory.ts:56`), so the function reads "main" vs "accessory" per workout.

### 2.2 Unseen main-lift PR

- A main-lift PR is a progress event with `type = "pr"` or `type = "no_band"` for a main lift, from a workout that is not a log result.
- `progress.prSeenAt` (kv-store, ISO time) is set to now whenever the Progress tab gains focus. Missing means "never": on first run after the update it is set without showing a dot, so old PRs don't light it.
- The dot shows when a main-lift PR's workout finished after `progress.prSeenAt`. `loadProgressSets` adds `workoutsTable.finishedAt` to its select, `ProgressSet` and `ProgressEvent` carry it as `finishedAt`. (Using `startedAt` would miss a PR when the tab is opened mid-workout.)
- **Where it runs:** a `useNewPr` hook in `app/(tabs)/_layout.tsx`, reloading in a `useFocusEffect` in the tabs layout (it fires when the tabs come back into view, e.g. after the workout screen closes) and when the app returns from the background (`AppState`). It uses the cached loaders `useProgress` uses (`cachedProgressSets`, `cachedExercises`, `cachedEquipment`, `cachedFirstWorkoutAt`, `src/db/historyCache.ts`), so a reload with unchanged data costs nothing, runs `records` and `mainLifts`, and passes `dot` to `ChalkTabBar`. It also does the first-run init, so old PRs never light the dot. The Progress screen reads the same hook's card content through a small context, so the two never disagree.
- The card's workout: the newest finished workout with a main-lift PR. `progress.prCardDismissed` (kv-store) holds the workout id the ✕ was pressed on. The card hides when that id matches, or when a finished app workout started after the card's workout. "Finished app workout" comes from `sets` with `source = "app"` (`workoutStarts` has no source).
- Editing or deleting history recomputes events, so a PR that no longer stands drops out of the dot and card on their own.

### 2.3 Weight chart

- Points: every weigh-in in the range. Line: one point per calendar day from `weightTrend(list, day).average` (mornings only, needs `TREND_MIN` = 3), the same as `trendLine` but over the whole range instead of 30 days. For 3Y and All, thin to one point per week so the line stays cheap to draw.
- Range start = today minus the range length, like the exercise chart; All = the first weigh-in. The change line compares the latest weigh-in with the first one in range.
- Workout bodyweights (`workout.bodyweightKg`) are not weigh-ins and are not plotted: they are clothed and fed.

### 2.4 Previous best on PR events

`records()` (`src/workout/progress/records.ts`) overwrites each exercise's `Best` as it goes, so the old value is lost. Before overwriting the headline kind on a `pr` or `no_band` event, it keeps a copy of the old bests on the event as `prev: { best: Best; at: string }`; the card turns it into text with `bestText` (keeping `format.ts` out of `records.ts`, which it imports from). No previous best → no `prev`.

## 3. Components and files

| Unit | Change |
|---|---|
| `src/components/ui/Icon.tsx` | Add the two-tone `graph` object icon |
| `src/components/progress/MeasureCard.tsx` | Becomes the bodyweight row (`BodyweightRow`), losing buttons, sites and lines |
| `src/components/measure/WeighInSheet.tsx` | Adds "Measure body" and the due / last-measured line |
| `src/components/measure/WeightChart.tsx` (new) | Range row, chart and hold readout for weigh-ins; reuses `ProgressChart`'s axis and readout helpers where they fit |
| `src/measure/chart.ts` (new) | Pure: weight ranges, available ranges, range points, average line, range change |
| `src/settings/chartRange.ts` | Adds `progress.weightRange` get / set |
| `app/measurements.tsx` | Overview top replaced by number, range row, chart; "Spots" renamed "Measurements" with the Measure link |
| `src/db/progressHistory.ts` + `src/workout/progress/types.ts` | Select and carry `section` and `finishedAt` |
| `src/workout/progress/records.ts` | Events carry `finishedAt` and `prev` (2.4) |
| `src/hooks/useNewPr.ts` (new) + `app/(tabs)/_layout.tsx` | Dot and card state at tab-bar level, with a context for the Progress screen |
| `src/workout/progress/mainLifts.ts` (new) | Pure: main-lift ids from progress sets (2.1) |
| `src/workout/progress/newPr.ts` (new) | Pure: unseen-PR flag and card content from events, main lifts and the two stored values (2.2) |
| `src/settings/prSeen.ts` (new) | kv-store get / set for `progress.prSeenAt` and `progress.prCardDismissed` |
| `src/components/progress/NewPrCard.tsx` (new) | The card (1.4) |
| `src/components/ui/ChalkTabBar.tsx` | Draws the dot on a tab given a `dot` flag |
| `src/components/guardrails/WatchOutCard.tsx` + `BodyCard.tsx` | Merged into one Watch out card |
| `src/components/progress/RecordCards.tsx` | Takes the main-lift set and an outlined exercise id; gets the label row with "See all ›" |
| `src/components/progress/StreakCard.tsx` | "Training by year ›" row; record tap navigates |
| `src/components/progress/WeekVolumeCard.tsx` + `BalanceBar.tsx` | Push / pull inside the week card, per shown week |
| `app/progress/year.tsx` (new) | The heatmap screen (1.6) |
| `app/progress/[exerciseId].tsx` | The add-result button (1.7) |
| `src/components/progress/LogResultSheet.tsx` | Optional `exercise` prop to start with one picked |
| `app/(tabs)/progress.tsx` | New order; drops Log result, Latest, the in-tab heatmap and its scroll refs |
| `src/components/progress/LatestFeed.tsx` | Used only by `latest.tsx` now |

## 4. Testing

- Unit tests (Jest) for the pure parts:
  - `mainLifts`: newest app workout decides; accessory after main flips it; Notion-only and log-only exercises are not main.
  - `newPr`: dot after a new PR, none after `prSeenAt` passes it, none on first run, card hides on ✕ and on a later workout, PR deleted → no dot.
  - `measure/chart`: range starts, greyed ranges, average line, change over range, a single weigh-in.
  - `records`: `prev` holds the old best and its date; none on a first PR; `finishedAt` passed through.
  - Push / pull counts for a past week (`weeklyVolume` already returns them, `weeklyVolume.ts:52`).
- Phone check over adb on the dev build (impulse.dev in front): the tab order, the + sheet with Measure, the weight screen ranges and hold, the dot after finishing a workout with a main-lift PR, the card's ✕, the exercise page's add-result flow, the year screen from the streak card.
