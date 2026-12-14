# Coming back after a long pause

A workout can be paused for hours: started in the morning, finished in the evening. Today resuming just restarts the clock. The body has cooled down, but nothing offers a warm-up, and the finish page never says the workout was split. This spec makes a long pause something the app reacts to and shows.

Decided with the user (2026-12-14):

- A **long pause** is one pause of **1 hour or more**. It is the threshold for the welcome-back sheet and for the "Split session" badge.
- A paused workout **stays one workout**, however long the pause. No "start a fresh one" offer: a morning start may be finished in the evening.
- The warm-up size depends on **how long the pause was and what is left to do**: only accessory exercises left gets less than a main exercise left.
- The sheet shows its pick, and the user can **switch None / Short / Full** before adding (design A).
- One **reminder 2 hours after pausing**.
- "How do you feel now?" saves a **second readiness**, next to the start one.
- A low second readiness **offers the light version** for what is left, and the guardrails use the **lower** of the two.

## 1. Welcome-back sheet

### When it opens

- On **any** resume of an active workout whose current pause (`pausedAt` → now) lasted **≥ 60 min**. There are four paths, and all of them open it:
  - the `resume()` function in `app/workout/[id].tsx` (~line 1721), used by the hero, the activity panel and the ⋯ menu's "Resume workout";
  - touching a set while paused (the `guard` that calls `resume()`);
  - the focus effect that resumes a paused workout when its screen is opened (~line 2876). This is the usual path after hours away: the reminder tap, the in-app bubble and the calendar all land there.
- `resumeWorkout` (`src/db/workoutSession.ts`) returns the length of the pause it just closed (ms, or null when the workout wasn't paused) instead of `true`/`false`. It is worked out from `pausedAt` before the resume clears it. Each caller opens the sheet when it gets ≥ 60 min. The focus effect reloads the workout before the screen shows it, so it hands the pause length to the screen through state.
- The pause is saved first, as today. The sheet only adds rows and a readiness; closing it changes nothing else.
- A pause under 60 min resumes as today, with no sheet.
- Finishing a paused workout never opens it.

### Left to do

The exercise rows of the workout, in workout order, that have at least one set neither done nor skipped, in the sections `main` and `accessory`. Warm-up rows don't count: what is left of the old warm-up isn't what the body needs now.

### The pick

A pure function `rewarmPick(pauseMs, left)` → `"none" | "short" | "full" | "finish"`:

| Left to do | 60 min – < 2 h | ≥ 2 h |
|---|---|---|
| At least one `main` row | short | full |
| Only `accessory` rows | none | short |
| Nothing | finish | finish |

- **finish**: the sheet says "Nothing left to do" and offers **Finish workout** (the existing finish flow) or **Close**. No switch, no drills.
- Otherwise the sheet opens on the pick, and the user can switch to any of None / Short / Full.

### The drills

- The ready warm-up key comes from `pickWarmup` run on the rows left (`src/workout/readyWarmups.ts`), not on the whole routine.
- **Full**: that ready warm-up's drills (`readyWarmup(key, library)`), as today's Warm-up card adds them.
- **Short**: its first 3 drills.
- **None**: no drills.
- The list under the switch shows each drill's name and target (reps, "/side", or seconds). The add button counts them: "Add 4 drills".

### Spot warm-ups

- The lock today (`spotLocks`, `src/workout/guardrails/spotLock.ts`) holds while a required drill row of the ease-back action isn't done. Once the morning's drills are done, nothing locks again. This spec reuses that rule rather than adding a second one:
- On a long-pause resume, for each live `easeSpot` action that still has an eased exercise left (`easedBy`: not undone, skipped or opened by a skip), the spot's drills are **added again as required drill rows**: new Warm-up rows with the same guardrail JSON (`requires` the action id) that the ease back writes today (`src/db/guardrails.ts`, ~line 509). These rows aren't done, so the eased exercises lock again by the existing rule.
- They are written with `insertWarmupRowsTx` directly, not `writeSpotDrills`: that one skips drills already in the Warm-up section, so it would add nothing the second time.
- This happens on resume itself, before the sheet shows, whatever the sheet's pick, and also when the sheet is skipped. A long pause undoes the spot warm-up; that part isn't optional.
- The sheet shows one red line per spot, "Knee: spot warm-up added again". The None / Short / Full choice is about the ready warm-up only.
- The exercise card's existing **Skip warm-up** (`warmupSkipPlan`) skips these new rows, as for any not-done drills, and opens the exercises. No new skip logic.

### Adding

- The drills become ordinary Warm-up rows, one set each, at the **start of the workout's Warm-up section**, the same way the Warm-up card adds ready warm-ups (`insertWarmupRowsTx`, `src/db/warmupRows.ts`). They are timed rows like the card's: rep drills get the existing seconds conversion (`drillSeconds`), even though the sheet lists them in reps.
- The ready drills go in after the spot drills, so they sit above them: the general warm-up comes first, then the spot drills.
- Every row the re-warm adds (ready drills and spot drills) gets `rewarm = true`, a new boolean column on `workout_exercise` (default false). It marks them for the "↺ re-warmed" tag (§3) and keeps them out of `addedWarmup` (`src/workout/readyWarmups.ts`), so a second copy of the morning's drills can't change the finish page's "keep this warm-up" suggestion.
- These rows belong to this workout only. They aren't saved to the routine.
- **Skip** closes the sheet and adds nothing.

### How do you feel now?

- A one-tap row of the five readiness batteries in the sheet, optional. It saves to a new column, `workouts.resumeReadiness` (int, 1–5, nullable). With several long pauses, the last answer wins.
- **Wrecked or Tired** (1–2, the start threshold) shows the existing `LightVersionOffer` for the rows left, after the sheet closes. Using a light version changes only rows left.
- The guardrails' "running on empty" check (`src/workout/guardrails/empty.ts`, fed by `src/workout/guardrails/history.ts`) reads `min(readiness, resumeReadiness)` where both are set. `WarningData.tsx`, which draws those workouts, shows the same lower value.

## 2. While paused

- The hero shows "Paused · 1 h 20 min" in place of "12:34 · Paused" once the pause passes 1 min. It updates once a minute.
- The ongoing workout notification shows "Paused since 11:20" while paused. It is set once, on pause, so it needs no refresh. The in-app `WorkoutBubble` shows "Paused · 1 h 20 min" like the hero. The overlay bubble over other apps stays hidden while paused, as today.
- **Reminder:** pausing schedules one local notification for `pausedAt + 2 h`: "Workout paused 2 h — resume or finish?" Tapping it opens the workout. Resume, finish or cancel cancels it. It is scheduled and cancelled the way `src/notifications/lightOfferNotifications.ts` does, with its own identifier per workout. Without notification permission nothing is scheduled.

## 3. Results

### Pause summary

A pure function `pauseSummary(workout)` → `{ count, totalMs, pauses }` built from `pauses` (`parsePauses`, `src/workout/sectionTimes.ts`). For a workout from before `pauses` was recorded, it has `pausedMs` > 0 but an empty list: `count` is null and `pauses` is empty, so only the total shows.

### Finish page

- Under the trained time, when `totalMs` ≥ 1 min: "Paused 4 h 12 min · 1 pause" ("· 2 pauses"; no count for old workouts).
- A thin timeline bar under it: green while trained, grey while paused, from start to finish. Hidden for old workouts and when there is no pause.
- With `resumeReadiness`: "Ready Fresh → Tired" next to the start battery.

### Section list

- `SectionTimesCard` lists one total per section in a fixed order, so a pause has no place between them. Instead, under the section rows, a **Pauses** list with one grey row per long pause: "Paused 4 h 12 · 11:20 – 15:32".
- "↺ re-warmed" on the row of the last long pause when the workout has `rewarm` rows with at least one set done.
- Short pauses (< 60 min) get no row; they are already left out of the gaps.

### Split session badge

- `isSplitSession(workout)`: some pause in `pauses` is ≥ 60 min. Old workouts with only `pausedMs` are never split.
- A small "Split session" tag on the finish page, and on the week calendar's event card next to the readiness battery (the calendar is the app's workout history; the month pill has no room).

## 4. Data

- **New columns**, with one migration:
  - `workouts.resumeReadiness` (int, nullable).
  - `workout_exercise.rewarm` (boolean, default false).
- Both need adding to backup and restore (`src/backup/backup.ts`). The snapshot upload to the API sends whole rows as JSON, so it carries them without an API change.
- Nothing else is stored: the pick, the summary and the badge are computed from `pauses`, `pausedAt` and the rows.

## 5. Tests

Unit tests, next to the existing ones in `src/workout/__tests__/`:

- `rewarmPick`: every cell of the table, the 60 min and 2 h edges.
- Left to do: done, skipped, partly done rows; warm-up rows left out.
- Short and Full drills for a pick; spot drills added with None.
- `pauseSummary`: no pause, several pauses, an old workout with only `pausedMs`.
- `isSplitSession`: a 59 min pause, a 60 min one, an old workout.
- `resumeReadiness` and `rewarm` survive a backup round trip (`src/backup/__tests__/backup.test.ts`).
- `resumeWorkout` returns the closed pause's length, and null for a running workout.
- Re-adding spot drills locks the eased exercises left again (`spotLocks`), and Skip warm-up opens them.
- `addedWarmup` ignores `rewarm` rows.

Then on the phone over adb: pause, move `pausedAt` back in the dev database, resume, and check the sheet, the added rows, the finish page and the badge.
