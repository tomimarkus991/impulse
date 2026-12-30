# Warm-up timer (roadmap 15)

A guided timer for the workout's Warm-up section, like the Bend app. Every Warm-up exercise becomes time only, and the timer plays them one after another, logging each set by itself. No ✓ after every drill, no drifting to less time than planned, and a warm-up that stays as long as planned. Today the user's Legs warm-up takes about 25 minutes.

Decided with the user (2026-12-09):

- The timer plays the **whole Warm-up section**, the user's own exercises too (Füsio harjutused 3 × 20).
- Rep targets become time at **3 s per rep**, rounded to 5 s, once.
- **− / + 5 s saves to the routine**: the new time is that exercise's time from now on.
- **Full screen** while it runs. **Pause shrinks it to a bar** over the workout list, so the list can be checked. Resume makes it full screen again.
- A **`timed` flag per row** marks a time-only target. Other sections are untouched.

Changed since (2026-12-13), and described below as built:

- **Any section plays**, not only Warm-up. Each section header has its own Play button.
- **A two-sided set is one step.** Its seconds are the total for both sides: 60 s is 30 s left, a 3 s switch, 30 s right.
- **❚❚ pauses in place.** **⌄** shrinks the player to the bar. Back does nothing while it is full screen.
- **A round picture in a progress ring**, the name centred, **ⓘ** for the exercise's info, **⏮ / ⏭** for the step before and the next one, and small − / + under the clock.
- **"Get ready" 3 · 2 · 1 before every resume.**
- **The done screen stays** until Finish workout or Back to list.

## 1. Behaviour

### Start

- **Play** sits in each section's header on the workout screen: Warm-up, Main, Accessory. It shows when:
  - the workout isn't finished,
  - it can be edited,
  - last time's sets have loaded (they set the card's row count), and
  - the section has at least one set not yet done or skipped.
- It is hidden while a timer is open.
- The button shows the section's time left with its breaks, for example "Play · 7 min".
- On the first Play of a section, every row of that section in the workout that isn't timed yet is converted and flagged timed. The same happens to that section's rows in the routine (§2.3). After that the timer opens and plays only that section.

### Steps

The timer plays a list of steps built from the section's rows, top to bottom:

- A row gets as many steps as its card shows set rows (the card's own count, `max(plannedSets, last time's sets)`, at least 1; last time's sets count here even when they were reps-only, so the card and the timer agree), less the sets already done or skipped. Füsio 3 × 60 s is three 60 s steps in a row. A row with `plannedSets` 0 ("as many as last time") gets last time's count, at least 1.
- A per-side set is **one step**. Its seconds are the total for both sides: the left half, a 3 s "Switch sides" gap, then the right half. 60 s is 30 s left, 3 s switch, 30 s right. An odd second goes to the left.
- Sets already done or skipped don't get steps.
- A step's length is the row's `targetMax` (or `targetMin`) in seconds. A per-side step adds the 3 s switch on top.

### Full-screen player

From top to bottom:

- "<SECTION> · 3 of 8", the time left for the whole section, and **⌄** on the right. There is no ✕: leaving the player always pauses, and the paused bar's ✕ stops. Under them a progress bar of the whole section by time, breaks included, gliding between ticks (a scaled fill, so it moves by fractions of a pixel).
- The exercise picture as a **240 px circle** (smaller on a short screen, down to a 160 px ring, so nothing runs off the bottom), in an orange **progress ring** of the step's time that glides between ticks. A per-side step's ring has two halves, left in orange and right in blue, with a tick where they meet. The switch gap doesn't fill the ring.
- **ⓘ** at the picture's top right.
- The name, **centred**.
- The side in its colour: "Left side", "⇄ Switch sides" or "Right side". "Set 2 of 3" when the row has more than one set.
- A big countdown (m:ss). During the switch it shows 3 · 2 · 1 in orange.
- Small **− 5 s** and **+ 5 s** under the clock.
- Big controls: **⏮**, **❚❚ / ▶**, **⏭**.
- A Next card: the next exercise's picture, name and side or set, and "break 5 s".

The last 3 seconds of a step and of a left side play the rest timer's countdown sound (the switch's own countdown stays quiet since 2026-12-30) (`playRestCountdown`, the same `startsCountdown` timing) with a haptic tap. The switch starts with a warning haptic. The screen stays on while the player runs or is in a break (`expo-keep-awake`).

Back (the button or the gesture) does nothing while the player is full screen, so a stray swipe can't close it.

### Break

- When a step ends, its set is logged (§1.6 Logging), and a break starts.
- The break says "Rest" with its own countdown. The Next card shows the step it leads to.
- When the break ends, the next step starts by itself.
- The break length defaults to 5 s. Tapping "break 5 s" on the strip shows − / + to change it by 5 s (0–60 s). It is kept in the key-value store as `warmupTimer.breakSec` for all warm-ups on this phone.
- A 0 s break goes straight to the next step.

### Controls

- **− / + 5 s** changes the running step's remaining and total time. The step never goes below 5 s in total and never below 1 s left.
  - On a per-side step's left side, both halves change. Once the left side has ended, it stays as it ran and only the right half changes.
  - The new total is saved as the row's time, in today's workout and in its routine row, in the same section (`setTimedSeconds`, §2.3).
  - Later sets of the same row use it too.
  - During a break, − / + is hidden.
- **❚❚** freezes the clock. The player stays full screen and ❚❚ becomes ▶.
- **⌄** pauses and shrinks the player into the bar (§1.5).
- **ⓘ** pauses and opens the exercise's info, with "Paused · 0:19 left" and Resume. Closing it any way resumes.
- **⏮** restarts the step when it is more than 3 s in. In its first 3 s, or in a break, it goes to the step before. On the first step it restarts. A paused clock stays paused.
  - A step played again that was logged already replaces its set when it ends. It is never logged twice.
  - A step played again that was skipped is logged when it ends. Its skip reason and pain stay as they were; they aren't cleared.
  - ⏭ on a step played again only moves on. The set stays as it was.
- **⏭** ends the current step and skips its whole set (`skipSet`). It goes to the break before the next step. In a break, it starts the next step now.
- **✕** on the paused bar stops the timer, after a "Stop the warm-up timer?" confirm. Logged sets stay. A per-side step that didn't end isn't logged. The rest stay undone for normal ✓ use. The saved timer state is cleared.

### Get ready

Every resume starts with a big orange "Get ready" 3 · 2 · 1 over the player: after ❚❚, after closing ⓘ, and from the bar. Each number has a haptic tap, without beeps (changed 2026-12-30: the beeps belong to the step's own countdown). Then the clock runs on from where it was. Pausing, shrinking or stopping during it calls it off.

### Paused bar

The bar is pinned at the top of the workout list:

- the picture, name, "Left side · 3 of 8", the frozen clock and **✕** (stop, asks first);
- below it, **−5 s**, **▶ resume** (filling the row), **+5 s** and **Skip**.

The workout list under it scrolls and works as usual. Resume opens the full screen, counts 3 · 2 · 1 and continues the clock.

### Logging

- A finished step logs a done set through `confirmSet`. The set has one segment with `seconds` = the seconds that actually ran, and no reps.
- A per-side step is logged once, when its right side ends, with two segments: left seconds and right seconds.
- A step played again with ⏮ replaces its set (`logTimedSet` by set number).
- `warmup` stays false. The row is in the Warm-up section, so it already counts as warm-up.

### End

After the last step the done screen shows, and stays:

- "<Section> done · 7:40" and "8 of 8 logged" (eased fade, no spring);
- while another section still has open exercises, one blue **On to <Section>** (the first open section after this one, else any open one) closes the player and scrolls to the next section's first card, and Finish workout isn't offered;
- once every exercise is done or skipped, **Finish workout** opens the screen's own finish flow and **Back to list** closes the player and scrolls to the next section's first card;
- either one clears the saved timer state.

### Background and reopening

- The clock works from timestamps (`startedAt`, the paused-at time, the total length), so it catches up after the app was in the background.
- When the app comes back mid-step, it shows the right time left.
- If one or more steps ended while the app was away, those steps' sets are logged with their full planned time, in order. The timer then continues at the right place.
- The timer state is kept in the key-value store under `warmupTimer.state`:
  - workout id
  - the section playing (a state saved before any section could play is Warm-up's)
  - current step key (workout exercise id, set number)
  - phase (step or break)
  - phase start
  - paused at
  - step length
  - a per-side step's left half, once − / + fixed it

  Opening that workout again shows the bar, paused, at that step. It isn't resumed by itself.

### Edge cases

- A row with no target, or an "as many as you can" target (`MAX_TARGET` 999), gets 30 s when it is made timed.
- An exercise of kind `time` already has seconds: flagged timed with no conversion. An exercise of kind `duration` has minutes: its targets × 60.
- A range target (8–12 reps) converts `targetMin` and `targetMax` each.
- Changes to the workout while paused (exercise removed, set ticked by hand, row added) rebuild the steps on resume. The current step is found again by its key. If it is gone, the timer moves to the next step that still exists.
- A workout with no routine (`presetId` null): − / + saves to today's row only.
- A finished workout has no Play button.

## 2. Data

### 2.1 Schema

One migration adds `timed integer NOT NULL DEFAULT 0` (boolean) to `template_item` and `workout_exercise`. With `timed`, `targetMin` and `targetMax` are seconds per set, both sides together when the exercise is per side.

- Starting a workout from a routine copies `timed` with the targets. That code lives wherever template rows become workout rows (`planWorkout` / session start).
- Backups and the server snapshot carry `timed`. `parseBackup` defaults it to false for older files. No backup version bump: a new column didn't bump it before (`warmupPlan`).
- `expo-keep-awake` is added as a direct dependency (`npx expo install expo-keep-awake`).

### 2.2 A timed row's kind

One rule: **a timed row's kind is `time`**, whatever its exercise's kind. A helper `rowKind(exerciseKind, timed)` returns it, and every place below uses it instead of the exercise's kind:

- `formatTarget` and the set placeholders: "60 s", "3 × 40 s", "1 × 60 s both sides". `formatTarget` gets a per-side argument for "both sides"; its callers (`ExerciseCard.tsx`, `TemplateItemCard.tsx`, `RoutinePreview.tsx`) pass it.
- `formatSet`: a logged timer set shows its seconds, not "0".
- Prefilled set rows (`startingRows` / `defaultDraft`, `app/workout/[id].tsx` and `ghostValues.ts`): last time's sets count only when they have seconds. Sets from before the row was timed (reps only) are ignored, so the rows prefill from the target.
- The set editor's fields (`SetEditor.tsx`): seconds.
- The finish page's `vsLastTime` / `setsLine` (`finishSummary.ts`): seconds.
- Progression bumps (`progression.ts`, `bumpRows`): a timed row is never bumped.
- Target hints across routines (`targetHint.ts`): no hint between a timed and an untimed row.

Editing a timed row's target in the routine editor or the workout edits seconds.

### 2.2a Where `timed` goes

- **Routine → workout** (`planFromTemplate`, `planWorkout.ts`): copied.
- **Copies** (copy to another routine or section, Undo restore, `insertTemplateItems`, the finish page's add and warmup lines): copied with `timed` and the targets as they are, in any section. Nothing is converted twice. A timed row copied into a routine whose section isn't timed yet leaves that section mixed until its next Play; that is expected.
- **Reordering inside a section** keeps `timed`. A played Main row stays timed.
- **Moving a routine row** to another section (`saveTemplateLayout`): keeps `timed` and its seconds, the same as a copy. Any section plays, so nothing is converted back.
- **Exercise change or swap** on a timed row: the row stays timed with its seconds.

### 2.3 Writes (`src/db/warmupTimer.ts`)

- **`makeSectionTimed(workoutId, section)`**, one transaction:
  - for every `workout_exercise` of the workout in that section that isn't timed:
    - reps exercises: `targetMin` and `targetMax` each become `repsToSeconds(target)`;
    - `time` exercises: kept;
    - `duration` exercises (minutes): each × 60;
    - no target, or `MAX_TARGET` 999: 30 s;
    - then `timed = 1`;
  - every `template_item` of that section in the workout's routine that isn't timed, converted the same way. So the routine's whole section becomes timed in one go, rows not in today's workout too.
  - A per-side row's target is each side, so its converted seconds are doubled to cover both: 10 reps each side → 60 s (30 s a side), the same as a ready drill (`drillSeconds`). No target or `MAX_TARGET` stays 30 s. A row already timed keeps its seconds.
- **`setTimedSeconds(workoutExerciseId, seconds)`**: sets `targetMin = targetMax = seconds` on the workout row and on its routine row. A workout row has no template id, so the routine row is found by order: the workout row is the n-th row with that exercise in its section, and it matches the routine's n-th row with that exercise there (by position). Rows added today only (status "added") save to today only. No match, no routine change.
- **`logTimedSet(workoutExerciseId, setNumber, sides, loadStyle, bodyweightKg)`**: `sides` is `[{ side: "both" | "left" | "right", seconds }]`. With no set at `setNumber` yet, it calls `confirmSet` with a draft of those seconds-only segments (`reps` null). A set already there (logged or skipped) is replaced: it is marked done and its segments rewritten. Its skip reason and pain stay.

### 2.4 Ready warm-ups

Ready warm-up drills are added timed, everywhere:

- in the routine editor (`addReady`);
- on the workout screen (`addSessionWarmup`);
- by the finish page's warmup line (`applyTemplateChanges`).

A rep drill's target becomes `repsToSeconds(target)`. The drills are written per side ("30 s each side", "10 each side"), and the list still shows them that way. A per-side drill's seconds are doubled when it is added, so the row holds both sides: "30 s each side" becomes 60 s (`drillSeconds`). `warmupMinutes` uses `repsToSeconds` for rep drills, so the card's minutes match the timer. The finish page's warmup line copies the workout rows' targets and `timed` (§2.2a), it doesn't convert again.

## 3. Code units

| Unit | Kind | What it does |
|---|---|---|
| `src/workout/warmupTimer/queue.ts` | pure | `buildSteps(rows)` → steps `{ workoutExerciseId, exerciseId, setNumber, setsTotal, perSide, seconds }`; `SWITCH_SEC` 3; `secondsLeft`; `playMinutes` |
| `src/workout/timedRows.ts` | pure | `rowKind`, `repsToSeconds` (3 × reps rounded to the nearest 5, at least 5), `toTimedTarget`, `fromTimedTarget`, `drillSeconds` |
| `src/workout/warmupTimer/clock.ts` | pure | State machine over a time source: `start`, `tick(now)` → phase, seconds left and the sets finished since the last tick; `partAt` (left, switch, right, the ring); `pause`, `resume`, `adjust(±5)`, `skip`, `back`; `getReadyLeft` |
| `src/db/warmupTimer.ts` | db | §2.3 |
| `src/components/warmupTimer/useWarmupTimer.ts` | hook | Ties the clock to an interval tick, sound, haptics, keep-awake, Get ready, logging, saved state |
| `src/components/warmupTimer/WarmupPlayer.tsx` | UI | Full screen (§1.3) and the done screen, eased entrances, custom `Icon`s, `RealButton` |
| `src/components/warmupTimer/ProgressRing.tsx` | UI | The ring round the picture, two halves for a per-side step |
| `src/components/warmupTimer/TimerInfoSheet.tsx` | UI | ⓘ's info over the paused timer |
| `src/components/warmupTimer/WarmupBar.tsx` | UI | Paused bar (§1.5) |
| `app/workout/[id].tsx` | screen | Play in each section header; player and bar on top; Finish workout and Back to list from the done screen |

Follow the design-library skill for the UI. Warm-up orange is `WARMUP_ORANGE` (`#FF9F0A`).

## 4. Left alone

- The rest timer and its notifications.
- Main and Accessory, until their own Play is pressed.
- Per-exercise warm-up sets inside Main exercises (`warmupPlan`, the "Warm-up · 1 set" box).
- The "Warm-up" preset routine.
- The finish page, except that its add and warmup lines copy timed rows as they are (§2.2a, §2.4).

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
  - a per-side step: left, switch, right, logged once; − / + before and after the left side ended;
  - − / + with its floors;
  - skip and ⏮ (restart, step before);
  - Get ready 3 · 2 · 1;
  - the end.
- **`warmupTimerDb.test.ts`** (in-memory database):
  - `makeSectionTimed` on the workout and the routine (reps, time, no target);
  - `setTimedSeconds` on both;
  - `logTimedSet` one side and per side;
  - a workout without a routine.
- **Flag copying:**
  - from routine to a new workout;
  - the ready warm-up add paths;
  - the backup round-trip and an old backup without `timed`.
- **`rowKind` users:** `formatTarget`, `formatSet`, prefilled rows ignoring reps-only history, `bumpRows` skipping timed rows, no target hint between timed and untimed.
- **Moving or copying a timed row:** to any section, it keeps `timed` and its seconds.
- **`makeSectionTimed` edge cases:** duration × 60, max target → 30 s, a range.
- **Phone (dev build):** a Legs workout through Play, full screen, pause to bar, resume, − / +, skip, the end, and the routine's saved times.
