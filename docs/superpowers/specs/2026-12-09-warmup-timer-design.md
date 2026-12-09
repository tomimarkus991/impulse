# Warm-up timer (roadmap 15)

A guided timer for the workout's Warm-up section, like the Bend app. Every Warm-up exercise becomes time only, and the timer plays them one after another, logging each set by itself. No ✓ after every drill, no drifting to less time than planned, and a warm-up that stays as long as planned. Today the user's Legs warm-up takes about 25 minutes.

Decided with the user (2026-12-09):

- The timer plays the **whole Warm-up section**, the user's own exercises too (Füsio harjutused 3 × 20).
- Rep targets become time at **3 s per rep**, rounded to 5 s, once.
- **− / + 5 s saves to the routine**: the new time is that exercise's time from now on.
- **Full screen** while it runs. **Pause shrinks it to a bar** over the workout list, so the list can be checked. Resume makes it full screen again.
- A **`timed` flag per row** marks a time-only target. Other sections are untouched.

## 1. Behaviour

### Start

- **Start warm-up** sits at the top of the Warm-up section of the workout screen. It shows when:
  - the workout isn't finished,
  - it can be edited, and
  - Warm-up has at least one set not yet done or skipped.
- The button shows the time left, for example "Start warm-up · 7 min".
- On the first start, every Warm-up row of the workout that isn't timed yet is converted and flagged timed. The same happens to its routine row (§2.3). After that the timer opens.

### Steps

The timer plays a list of steps built from the workout's Warm-up rows, top to bottom:

- A row gets as many steps as its card shows set rows (the card's own count, `max(plannedSets, last time's sets)`, at least 1; last time's sets count here even when they were reps-only, so the card and the timer agree), less the sets already done or skipped. Füsio 3 × 60 s is three 60 s steps in a row. A row with `plannedSets` 0 ("as many as last time") gets last time's count, at least 1.
- A per-side exercise is one step per side, left then right, for each set.
- Sets already done or skipped don't get steps. A per-side set whose left side is done but right isn't doesn't occur, because a set is logged once both sides are done.
- A step's length is the row's `targetMax` (or `targetMin`) in seconds.

### Full-screen player

From top to bottom:

- "<Warm-up title> · 3 of 8" and the time left for the whole warm-up, with a progress bar of all steps.
- The exercise picture (`Picture`, the photo or the coloured letter).
- The name.
- The side ("LEFT SIDE" / "RIGHT SIDE") for per-side steps, and "Set 2 of 3" when the row has more than one set.
- A big countdown (m:ss).
- Controls: **−5 s**, **pause**, **+5 s**, and **Skip ›** under them.
- A next-up strip: "Next: <name or Right side>" and "break 5 s".
- A **✕** in the corner.

The countdown's last 3 seconds play the rest timer's countdown sound (`playRestCountdown`, the same `startsCountdown` timing) with a haptic tap. The screen stays on while the player runs or is in a break (`expo-keep-awake`).

### Break

- When a step ends, its set is logged (§1.6 Logging), and a break starts.
- The break shows the next step's picture, name and side, with its own countdown.
- When the break ends, the next step starts by itself.
- The break length defaults to 5 s. Tapping "break 5 s" on the strip shows − / + to change it by 5 s (0–60 s). It is kept in the key-value store as `warmupTimer.breakSec` for all warm-ups on this phone.
- A 0 s break goes straight to the next step.

### Controls

- **− / + 5 s** changes the running step's remaining and total time. The step never goes below 5 s in total and never below 1 s left.
  - The new total is saved as the row's time, in today's workout and in its routine row (`setWarmupSeconds`, §2.3).
  - Later sets of the same row use it too.
  - During a break, − / + is hidden.
- **Pause** freezes the clock and shrinks the player into the bar (§1.5).
- **Skip** ends the current step and skips its whole set (`skipSet`). On a per-side set, skipping either side skips both, and a left side that already ran is dropped. It goes to the break before the next step.
- **✕** stops the timer. Logged sets stay. A per-side set whose left side ran but right didn't is dropped and stays undone. The rest stay undone for normal ✓ use. The saved timer state is cleared.

### Paused bar

The bar is pinned at the top of the workout list:

- the picture, name, "Left side · 3 of 8" and the frozen clock;
- below it, **−5 s**, **▶ resume**, **+5 s** and **Skip**.

The workout list under it scrolls and works as usual. Resume opens the full screen and continues the clock.

### Logging

- A finished one-side step logs a done set through `confirmSet`. The set has one segment with `seconds` = the seconds that actually ran, and no reps.
- A per-side set is logged once its right side ends, with two segments: left seconds and right seconds.
- `warmup` stays false. The row is in the Warm-up section, so it already counts as warm-up.

### End

After the last step:

- "Warm-up done · 7:40" shows for 2 s (eased fade, no spring);
- the player closes;
- the workout screen scrolls to the first Main card;
- the saved timer state is cleared.

### Background and reopening

- The clock works from timestamps (`startedAt`, the paused-at time, the total length), so it catches up after the app was in the background.
- When the app comes back mid-step, it shows the right time left.
- If one or more steps ended while the app was away, those steps' sets are logged with their full planned time, in order. The timer then continues at the right place.
- The timer state is kept in the key-value store under `warmupTimer.state`:
  - workout id
  - current step key (workout exercise id, set number, side)
  - phase (step or break)
  - phase start
  - paused at
  - step length
  - the left side's seconds, while a per-side set's right side runs

  Opening that workout again shows the bar, paused, at that step. It isn't resumed by itself.

### Edge cases

- A Warm-up row with no target, or an "as many as you can" target (`MAX_TARGET` 999), gets 30 s when it is made timed.
- An exercise of kind `time` already has seconds: flagged timed with no conversion. An exercise of kind `duration` has minutes: its targets × 60.
- A range target (8–12 reps) converts `targetMin` and `targetMax` each.
- Changes to the workout while paused (exercise removed, set ticked by hand, row added) rebuild the steps on resume. The current step is found again by its key. If it is gone, the timer moves to the next step that still exists.
- A workout with no routine (`presetId` null): − / + saves to today's row only.
- A finished workout has no Start warm-up button.

## 2. Data

### 2.1 Schema

One migration adds `timed integer NOT NULL DEFAULT 0` (boolean) to `template_item` and `workout_exercise`. With `timed`, `targetMin` and `targetMax` are seconds per set (per side when the exercise is per side).

- Starting a workout from a routine copies `timed` with the targets. That code lives wherever template rows become workout rows (`planWorkout` / session start).
- Backups and the server snapshot carry `timed`. `parseBackup` defaults it to false for older files. No backup version bump: a new column didn't bump it before (`warmupPlan`).
- `expo-keep-awake` is added as a direct dependency (`npx expo install expo-keep-awake`).

### 2.2 A timed row's kind

One rule: **a timed row's kind is `time`**, whatever its exercise's kind. A helper `rowKind(exerciseKind, timed)` returns it, and every place below uses it instead of the exercise's kind:

- `formatTarget` and the set placeholders: "60 s", "3 × 40 s", "30 s each side". `formatTarget` gets a per-side argument for "each side"; its callers (`ExerciseCard.tsx`, `TemplateItemCard.tsx`, `RoutinePreview.tsx`) pass it.
- `formatSet`: a logged timer set shows its seconds, not "0".
- Prefilled set rows (`startingRows` / `defaultDraft`, `app/workout/[id].tsx` and `ghostValues.ts`): last time's sets count only when they have seconds. Sets from before the row was timed (reps only) are ignored, so the rows prefill from the target.
- The set editor's fields (`SetEditor.tsx`): seconds.
- The finish page's `vsLastTime` / `setsLine` (`finishSummary.ts`): seconds.
- Progression bumps (`progression.ts`, `bumpRows`): a timed row is never bumped.
- Target hints across routines (`targetHint.ts`): no hint between a timed and an untimed row.

Editing a timed row's target in the routine editor or the workout edits seconds.

### 2.2a Where `timed` goes

- **Routine → workout** (`planFromTemplate`, `planWorkout.ts`): copied.
- **Copies inside Warm-up** (copy to another routine, Undo restore, `insertTemplateItems`, the finish page's add and warmup lines): copied with the targets as they are. Nothing is converted twice. A timed row copied into a routine whose Warm-up isn't timed yet leaves that routine mixed until its next Start warm-up; that is expected.
- **Leaving Warm-up** (move to another section, copy into another section, the finish page adding it to another section): `timed` is cleared and the target converted back:
  - reps exercises: seconds ÷ 3, rounded, at least 1;
  - `time`: kept;
  - `duration`: seconds ÷ 60, rounded, at least 1.
- **Exercise change or swap** on a timed row: the row stays timed with its seconds.

### 2.3 Writes (`src/db/warmupTimer.ts`)

- **`makeWarmupTimed(workoutId)`**, one transaction:
  - for every Warm-up `workout_exercise` of the workout that isn't timed:
    - reps exercises: `targetMin` and `targetMax` each become `repsToSeconds(target)`;
    - `time` exercises: kept;
    - `duration` exercises (minutes): each × 60;
    - no target, or `MAX_TARGET` 999: 30 s;
    - then `timed = 1`;
  - every Warm-up `template_item` of the workout's routine that isn't timed, converted the same way. So the routine's whole Warm-up becomes timed in one go, rows not in today's workout too.
- **`setWarmupSeconds(workoutExerciseId, seconds)`**: sets `targetMin = targetMax = seconds` on the workout row and on its routine row. A workout row has no template id, so the routine row is found by order: the workout row is the n-th Warm-up row with that exercise, and it matches the routine's n-th Warm-up row with that exercise (by position). No match, no routine change.
- **`logTimedSet(workoutExerciseId, sides, loadStyle, bodyweightKg)`**: `sides` is `[{ side: "both" | "left" | "right", seconds }]`. It calls `confirmSet` with a draft of those seconds-only segments (`reps` null).

### 2.4 Ready warm-ups

Ready warm-up drills are added timed, everywhere:

- in the routine editor (`addReady`);
- on the workout screen (`addSessionWarmup`);
- by the finish page's warmup line (`applyTemplateChanges`).

A rep drill's target becomes `repsToSeconds(target)`. `warmupMinutes` uses `repsToSeconds` for rep drills, so the card's minutes match the timer. The finish page's warmup line copies the workout rows' targets and `timed` (§2.2a), it doesn't convert again.

## 3. Code units

| Unit | Kind | What it does |
|---|---|---|
| `src/workout/warmupTimer/queue.ts` | pure | `buildSteps(rows, sets)` → steps `{ workoutExerciseId, exerciseId, setNumber, setsTotal, side, seconds }`; `repsToSeconds(reps)` = 3 × reps rounded to the nearest 5, at least 5; `secondsLeft(steps, from, breakSec)` |
| `src/workout/warmupTimer/clock.ts` | pure | State machine over a time source: `start`, `tick(now)` → phase, seconds left and the steps finished since the last tick; `pause(now)`, `resume(now)`, `adjust(±5, now)`, `skip(now)` |
| `src/db/warmupTimer.ts` | db | §2.3 |
| `src/components/warmupTimer/useWarmupTimer.ts` | hook | Ties the clock to an interval tick, sound, haptics, keep-awake, logging, saved state |
| `src/components/warmupTimer/WarmupPlayer.tsx` | UI | Full screen (§1.3), eased entrances, custom `Icon`s, `RealButton` |
| `src/components/warmupTimer/WarmupBar.tsx` | UI | Paused bar (§1.5) |
| `app/workout/[id].tsx` | screen | Start warm-up button in the Warm-up header; player and bar on top; scroll to Main at the end |

Follow the design-library skill for the UI. Warm-up orange is `WARMUP_ORANGE` (`#FF9F0A`).

## 4. Left alone

- The rest timer and its notifications.
- Main and Accessory.
- Per-exercise warm-up sets inside Main exercises (`warmupPlan`, the "Warm-up · 1 set" box).
- The "Warm-up" preset routine.
- The finish page, except the warmup line adding timed rows (§2.4).

## 5. Tests

- **`queue.test.ts`:**
  - step order with several sets and sides;
  - the step count matches the card (plannedSets 0, more sets last time);
  - done and skipped sets have no steps;
  - `repsToSeconds` (8 → 25, 20 → 60, 1 → 5);
  - the time left.
- **`clock.test.ts`:**
  - step → break → next step;
  - a 0 s break;
  - pause and resume;
  - catching up across several steps after a long gap;
  - a per-side set: skip on the right side drops the left; restore from saved state keeps the left seconds;
  - − / + with its floors;
  - skip;
  - the end.
- **`warmupTimerDb.test.ts`** (in-memory database):
  - `makeWarmupTimed` on the workout and the routine (reps, time, no target);
  - `setWarmupSeconds` on both;
  - `logTimedSet` one side and per side;
  - a workout without a routine.
- **Flag copying:**
  - from routine to a new workout;
  - the ready warm-up add paths;
  - the backup round-trip and an old backup without `timed`.
- **`rowKind` users:** `formatTarget`, `formatSet`, prefilled rows ignoring reps-only history, `bumpRows` skipping timed rows, no target hint between timed and untimed.
- **Leaving Warm-up:** move and copy convert back and clear `timed`.
- **`makeWarmupTimed` edge cases:** duration × 60, max target → 30 s, a range.
- **Phone (dev build):** a Legs workout through Start warm-up, full screen, pause to bar, resume, − / +, skip, the end, and the routine's saved times.
