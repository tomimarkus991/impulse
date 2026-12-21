# Guardrails — Design

**Date:** 2026-12-08
**Roadmap:** spec 5 (`2026-12-02-roadmap.md`)
**Depends on:** spec 3, Check-ins (`2026-12-05-check-ins-design.md`), for pain, sick and injured days, readiness and RPE. Spec 4, Progress (`2026-12-06-progress-design.md`), for its history query, working sets, weekly volume per pattern and the starting rows.

## Goal

Warn the athlete before the mistakes the training log shows cost the most progress: volume jumps, coming back at full volume after a break, exercises that quietly drop out, rising pain, no deloads, and training on empty. Each warning explains itself with the user's numbers and offers a one-tap fix to the next workout, which the user can undo. Going against a warning on a comeback shows what happened the last times they did the same.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| What a warning does | Warns and offers a fix the user confirms | User picked B of warn only / warn + fix / auto-change. Matches Progress's "suggest a bump, you confirm" |
| Where warnings show | A "Watch out" section on the Progress tab, and cards at the start of a workout when they touch that workout | User picked B. Push notifications were left out (option C) |
| Tapping a Watch out row | Opens a warning page: explanation, fix and dismiss buttons on top, the data behind it below | User merged a detail sheet (A, has the text and buttons) with the related screen (B, has the data) |
| Overriding | "Train as planned" / "Keep" opens a sheet. With history it lists the user's past times that went wrong; without it, a general warning | User asked for evidence when there is data and a plain risk warning when there isn't |
| Rules | Volume jump, ramp-up after time off, dropped out, pain trend, deload reminder, running on empty | The first five from the roadmap; the user approved the thresholds. Running on empty (readiness / RPE) was added on request |
| Computation | Pure functions over the Progress history query, the pain table and day outcomes. Only the user's choices are stored | Same reason as Progress: edits, import and restore can't leave a stale warning. A stored warnings table and server-side rules were rejected |
| Pain → exercises | The exercises a spot hurt on come from the pain table's `setId` / `workoutId` | No exercise-to-joint mapping exists; the log already says which sets hurt |
| Notifications | Not in this spec | User chose B over C; can be its own small spec on top of `notifications/` |

## 1. Screens

### 1.1 Watch out (Progress tab)

A section between the record cards and Latest, titled "Watch out · N", shown only when N > 0. One row per active warning, most severe first: a coloured dot (red pain, amber load, blue dropped out), a bold title, a one-line reason and a ›.

| Rule | Title | Reason line |
|---|---|---|
| Pain trend | Left elbow pain rising | 3 → 4 → 6 over your last 3 workouts |
| Volume jump | Vertical pull up 45% | 16 sets this week, average 11 |
| Ramp-up | Back after 12 days off | Ease in over 3 workouts |
| Dropped out | Weighted dip dropped out | Last done 24 days ago, 6× in the 8 weeks before |
| Deload | Time for a lighter week | 5 weeks in a row with no lighter week |
| Running on empty | Running on empty | Readiness 2, 1, 2 over your last 3 workouts |

Severity: pain red; volume jump, ramp-up, deload and running on empty amber; dropped out blue.

### 1.2 Warning page (`app/progress/warning/[key].tsx`)

- "‹ Progress" back link and a title naming the subject: the pattern ("Vertical pull"), the spot ("Left elbow"), the exercise, or "Comeback" / "Deload" / "Readiness".
- **Top card** with a left border in the severity colour: the headline in that colour ("Up 45% this week"), a sentence with the user's numbers, a sentence on why it matters, a blue fix button ("Cap next pull day at 12 sets", "Skip elbow exercises next workout 🛡", "Ease in next workout", "Add to next workout", "Make this week a deload", "Make next workout lighter") and a grey "Dismiss for 7 days".
- **Data card** below, by rule:
  - Volume jump: sets per week for the last 5 weeks, this week in amber, a dashed line at the 4-week average; then this week's sets per exercise.
  - Pain trend: the spot's scores per session as bars coloured yellow → red; then "Loads this spot": exercises the spot hurt on, with how many workouts.
  - Ramp-up: days off and why (no workouts / 🤒 / 🤕), and the planned ramp 60 → 80 → 100%.
  - Dropped out: the exercise's sessions over the last 12 weeks; last time's sets.
  - Deload: sets per week for the last 6 weeks with the average line.
  - Running on empty: the last 5 workouts' readiness and RPE.
- When the fix is already queued, the button reads "Queued for next workout · Undo".

### 1.3 Workout start cards

At the top of a new workout, above the readiness card, one card per active warning that touches this workout (its exercises, its patterns, or every workout for ramp-up, deload and running on empty). Same left border, title and a short explanation, a blue fix button and a grey keep button ("Train as planned", "Keep"). A fix already queued from the warning page arrives applied, with the card replaced by the applied line (1.4).

A pain card (2.5) also shows, under the title, the score as a coloured badge ("6/10") and where it came from: the exercises it hurt on ("on Shoulder shrug, Dip") or, for a body log, its cause and "still there since 12 Dec". Under the explanation, chips name every exercise of this workout the fix touches, all of them however many: a skip card shows the exercises; an ease-back-in card shows its spot's warm-up drills ("Warm-up first") and then each exercise with what it becomes ("Dip → Bench dip", "Shoulder shrug · 60%").

### 1.4 After a fix

Like Progress's bump: changed values are green, and each changed exercise gets one line under its header, for example "60% · 2 sets, +12 kg", with Undo on the right. A workout-wide fix also gets one line at the top ("Easing in · day 1 of 3 · 60%", Undo) and the hero subtitle says it ("easing in 60%"). Skipped exercises show as skipped with 🛡 and the spot. Undo on an exercise restores its prefill without the fix; Undo on the top line undoes the fix for the whole workout.

### 1.5 Override sheet

Tapping the keep button opens a bottom sheet:

- **With history (C):** "⚠ Last time you did this", "You've come back at full volume after a break 2 times. Both went wrong:", then one row per time that went wrong, newest first: date, what happened before ("10 days off, back at 100%"), and the outcome in red or amber ("Injured 9 days later (left elbow 🤕)", "Sick again 6 days later 🤒"). When some times went fine, the line reads "N times, M went wrong" and only the wrong ones are listed.
- **Without history (D):** "⚠ Risky comeback" (or the rule's own title), a sentence on why, and "You have no comebacks of your own yet to compare with."
- Buttons: blue "Ease in instead" (the fix) and red-text "Train at 100% anyway" (records an override and closes).

Each rule has its own history check and wording (section 2.4).

## 2. Rules

All rules are pure functions in `mobile/src/workout/guardrails/`, one file each, taking a `GuardrailInput` (working sets from the Progress history query, pain rows, day outcomes, workouts with readiness and RPE, now) and returning `Warning[]`:

```ts
type Warning = {
  rule: "volume" | "rampUp" | "droppedOut" | "pain" | "deload" | "empty";
  key: string;            // e.g. "volume:vertical_pull", "pain:joint:elbow:left", "droppedOut:<exerciseId>"
  severity: "red" | "amber" | "blue";
  title: string;
  reason: string;
  level: number;          // how bad, to tell a worse warning from a dismissed one (2.3)
  fix: Fix;
};
```

Weeks run Monday to Sunday, local, as in Progress spec 2.4. A working set is Progress's: not a warm-up, not skipped. Log results (`source: "log"`) don't count toward volume. A **training workout** is a workout with status `finished`, any source except `log`, and at least one working set; only training workouts end a break. Sick and injured days are workout rows with those statuses (`mobile/src/workout/eventOutcome.ts`).

A **pain session** is one workout, or one day for pain logged with no `workoutId`. When a spot has several scores in one session (several sets), the session's score is the highest.

### 2.1 The rules

| Rule | Fires when | Level | Fix |
|---|---|---|---|
| Volume jump | A pattern's working sets this week are more than 30% above its average over the 4 full weeks before, this week has at least 6, that average is at least 4 sets, and this week is at least 4 sets above it. Mobility and cardio never warn | % over average | Cap: that pattern's sets in the next workout that has it, this week, at `ceil(avg × 1.1) − sets already this week`. When that is less than the number of the pattern's exercises in the workout, each keeps 1 set. A cap waits up to 7 days for a workout with the pattern, also past Sunday (tapped on a Sunday it lands on next week's workout); a workout after its week ends gets 1 set per exercise of the pattern, since the sets left were that week's |
| Ramp-up | 7 or more days since the last training workout, or a sick or injured day since it | days off | Ease in: sets and added kg at 60%, then 80%, then 100% over the next 3 training workouts |
| Dropped out | An exercise with working sets in at least 4 sessions in the 8 weeks before has none for the last 21 days. Also per pattern on the same terms. An exercise whose pattern also dropped out shows only as the pattern. Mobility and cardio never warn, as a pattern or an exercise. When 3 or more exercises reach their day 21 in one Monday–Sunday week (a program switch), none of them shows as an exercise, and a dropped pattern whose day 21 falls in that week doesn't show either. That week comes from each drop's last-done date, counting drops still ahead and ones already come back from, so it doesn't change from day to day. When training paused for 21+ days right after the last time (a break), the 21 days count from the first workout after the break. Sets in a warm-up section count as done (an exercise moved to the warm-up hasn't dropped out) | days since | Add back: the exercise at the end of the main section, prefilled with last time's sets (for a pattern: its most-trained exercise), only in a workout of a preset it had working sets in (else it stays queued). No add-back when the exercise is still in a preset's template |
| Pain trend | A spot and side (`kind`, `part`, `side`) whose last 3 pain sessions each scored higher than the one before, the latest within 14 days; or a score of 6 or more in the last 7 days. Only `reason` pain (or null) counts | latest score | Skip while the pain is still there or rising, else ease back in (2.5) |
| Deload | The 5 most recent full weeks each have working sets, and none of them is a lighter week. A **lighter week** has total working sets below 70% of the average of the 4 full weeks before it | weeks since the last lighter week | Deload: for 7 days every workout has half the sets (rounded up, at least one fewer), same load, no bump |
| Running on empty | 3 finished workouts in a row with readiness ≤ 2 or RPE ≥ 9 (either counts per workout). Workouts with neither recorded break the run | workouts in the run | Lighter day: the next workout has 70% of sets (rounded up, at least one fewer), same load, no bump |

A sick or injured day in the 4 weeks before also means no volume jump fires that week; the ramp-up covers it.

The minimum average of 4 sets, the mobility and cardio exception and the program-switch rule were added after a replay of the rules over the user's real history (2026-12-08) showed volume jumps on rarely trained patterns ("Mobility up 1100%, 6 sets this week, average 1") and dozens of dropped-out rows for warm-up drills and whole programs left at once. Warm-up sets and the Warm-up section were already left out, as Progress leaves them out of working sets.

### 2.2 Applying a fix

**When.** `applyGuardrailFixes(tx, workoutId)` runs inside `startWorkout`'s transaction (`mobile/src/db/workoutSession.ts:299`) after the template rows are written. It applies every queued fix and every active one (ease in not yet at 100%, a deload before its `until`) and sets the action's `appliedWorkoutId` to this workout. A fix tapped on a workout-start card (1.3) runs the same function on the open workout. A fix queued while another workout is active waits for the next one started.

**How, per fix.** Changes that alter the exercise list are database writes; changes to values are read when the starting rows are built (`mobile/app/workout/[id].tsx:383`), after `startingRows` and the bump, so a guardrail always has the last word:

| Fix | Write at start | Read at render |
|---|---|---|
| Sets at a % (ease in, deload, lighter day) | `plannedSets` → `min(effective − 1, ceil(effective × p))` when effective is 2 or more, so every fix cuts at least one set (1 stays 1), where effective is `plannedSets`, or last time's set count when `plannedSets` is 0 ("as many as last time", `mobile/src/workout/ghostValues.ts:33`); the old value is kept in `workout_exercise.guardrail` | — (the row count follows `plannedSets`) |
| Added kg at a % (ease in only) | the % in `workout_exercise.guardrail` | added kg `× p`, rounded down to the plate step; a banded row gets one level more band help at 60% and 80%, as the banded warm-ups do |
| No bump (ease in below 100%, deload, lighter day) | flag in `workout_exercise.guardrail` | the bump is not applied |
| Cap | effective sets (as above) lowered from the pattern's last exercise first, at least 1 each | — |
| Add back | a new `workout_exercise` row at the end of the main section, as `addSessionExercise` does (`workoutSession.ts:603`), status `added`, with `plannedSets` set to last time's set count | prefilled from last time as usual |
| Skip for pain | each exercise skipped as `skipSessionExercise` does (`workoutSession.ts:761`), with `protect` pain rows for the spot | — |

**Undo.** `workout_exercise.guardrail` (JSON: `actionId`, `plannedSetsBefore`, `loadPct`, `noBump`, `undone`) holds each exercise's part of a fix, like `bumpUndone` does for the bump (`mobile/src/db/schema.ts:141`). Undo on an exercise restores `plannedSetsBefore`, sets `undone` (which also brings back the bump), removes an added exercise or unskips a skipped one. Undo on the workout-wide line does that for every exercise and sets the action's `undoneAt`.

**Ease in progress.** Each training workout after the first moves it one step; after the 100% workout it ends. A new break restarts it.

### 2.3 Dismissing

"Dismiss for 7 days" hides that `key` for 7 days. It shows again early when its `level` gets worse than when it was dismissed (pain score up, % higher, more days off). Dropped out never shows early: its days since only grow, which is not getting worse.

Dropped out also has "I've removed this exercise" ("I've stopped training this" for a pattern) for a deliberate drop. It is a dismissal with no `until`, and hides the warning until the exercise is done again: while its last-done day is the one it was removed with (`level` + days since the dismissal ≤ the warning's `level`). Dropping it again later warns again.

### 2.4 Override history

`comebacks(input)` finds past breaks: 7 or more days with no finished workout, or a sick or injured day. For each it takes the first workout back and calls it "full" when its working sets were at least 90% of the average of the 3 workouts before the break. A full comeback "went wrong" when a sick day, an injured day or a pain score of 6+ followed within 14 days. Sheet C lists the full comebacks that went wrong; with none, sheet D.

The other rules use the same shape:

| Rule | Past times counted | Went wrong when |
|---|---|---|
| Ramp-up | Full comebacks | Sick, injured or pain 6+ within 14 days |
| Volume jump | Weeks that would have fired for the same pattern and were not capped | Injured or pain 6+ within 14 days |
| Pain trend | Times the spot would have fired and the user trained the exercises anyway | That spot at a higher score, or an injured day, within 14 days |
| Deload | Runs of 5+ full weeks with no lighter week | Sick or injured within 14 days of the run's end |
| Running on empty | Runs of 3 that the next workout trained at full volume | Sick or injured within 7 days |
| Dropped out | — | Always sheet D's wording; there is no "anyway" risk, the keep button just keeps the workout as planned without a sheet |

Overrides the user taps are stored (section 3) and count as past times from then on.

`comebacks` and a `deloads(input)` helper (the lighter weeks, as defined in 2.1) are exported for the paused achievements spec ("Deload taken", "Came back steady").

### 2.5 Pain: skip or ease back in

Added 2026-12-14. Skipping every exercise of a spot for weeks leaves it weaker; after pain, the spot needs easier work to get strong again. So a pain warning skips only while it still hurts, and otherwise eases the spot back in.

**Which fix.** A pain warning (red, sore or old, `pain.ts`) offers:

- **Skip**, as before, when the pain is still there or rising: a body log of the spot that is still there (`ongoing`), or the last 3 sessions rising (the red rule's `rising`). A skip card also offers "Ease them back in instead" as a second grey button, above Keep. Its spot drills are suggested, not required, since the spot isn't trained that day.
- **Ease back in** otherwise: a 6+ from days ago with nothing still there, and the old-pain card (120 days). The card's title ends "· ease back in" instead of "· take it slow".

**Ease back in** (fix kind `easeSpot`, with the spot, the exercise ids and the step) covers the exercises of the workout that load the spot's region (`startCards.ts` `painCard`), plus the ones it hurt on:

- **Easier version.** Step 1: an exercise with a progression ladder (`progressions.ts` `laddersFor`) is swapped for the step just below it, as "Change step" swaps (`changeStep.ts`), keeping its set count; one without a ladder step below keeps the exercise at 60% load (the ease-in load %: added kg × 0.6, more band help, `guardrailRows`), and an exercise with no kg or bands does 60% of its reps or hold time. Step 2: the exercise itself at 80%. Step 3: back to full, and the fix ends.
- **Climb.** The steps run over the next workouts that have any of those exercises, one step per workout, as ease in does (2.2). Only workouts change; the saved routine stays as it is.
- **Pain on the way.** A pain score on the spot during the climb (any score above 0) moves the next workout one step back (80% → 60% / easier step; at step 1 it stays). A score of 6 or more, or a body log still there, switches the warning to the skip card.
- **Spot warm-up, required.** Each workout of the climb puts the spot's drills (`spotWarmups.ts` `spotWarmupFor`, the same 2–3 drills the sore-spot card offers) first in the Warm-up section, with 🛡. The eased exercises are locked until every drill is done: their header shows "🔒 Finish the traps warm-up first". Tapping a locked exercise asks "Skip the warm-up?"; confirming opens it and records the skip (the drills go in as skipped with the reason `guardrail`). After the climb the drills go back to being the optional sore-spot card.

**Undo.** Undo on an eased exercise swaps the original back and drops its load %; Undo on the workout line undoes the step for the whole workout, removes the drills it added and unlocks the exercises. The action's step does not move on for an undone workout.

## 3. Data

### 3.1 `guardrail_action` table

| Column | Type | Notes |
|---|---|---|
| `id` | text | UUID |
| `key` | text | the warning's key |
| `kind` | text | `fix` \| `dismiss` \| `override` |
| `fix` | text | JSON of the fix and its numbers; null for dismiss |
| `level` | real | the warning's level when the action was taken |
| `createdAt` | text | UTC ISO |
| `until` | text | end of a dismissal or a deload week; null otherwise |
| `appliedWorkoutId` | text | the workout a queued fix was applied to; for ease in, the latest |
| `undoneAt` | text | set by Undo |

A fix is queued when its `appliedWorkoutId` is null and it isn't undone; a queued pain skip lapses 14 days after it was queued, and a cap 7 days after it was queued. A warning with a queued or active fix shows its row in Watch out with "Queued" or the active step, and no fix card at the workout start.

### 3.2 Backup and snapshot

A new nullable column `workout_exercise.guardrail` (text, JSON, see 2.2).

Backup and snapshot go to version 5 (`mobile/src/backup/backup.ts:17` is 4), on both ends:

- **Mobile:** `BACKUP_VERSION`, the `WorkoutData` type (`backup.ts:19-29`), `parseBackup`'s version check and per-version lists (`backup.ts:407-427`), `parseWorkoutExercise` (the `guardrail` field), `TABLES` (`fileBackup.ts`) and the snapshot builder (`localSnapshot.ts`). Versions 1–4 restore with no actions and a null `guardrail`.
- **API:** `SnapshotDto` accepts 1–5, with its message and doc comment updated (`api/src/main/java/com/impulse/api/dto/SnapshotDto.java:11-14`), and `SnapshotService`'s per-version list checks (`SnapshotService.java:93-105`) gain version 5 with `guardrailActions`, so the coach (spec 6) can read overrides later. Without this the upload is rejected.

## 4. Testing

- Unit tests per rule and per fix with fixed histories, written test-first in `workout/guardrails/__tests__/`, including the edges: 29% vs 31%, 5 vs 6 sets, an average of 3.75 vs 4 sets, 6 vs 7 days off, 20 vs 21 days dropped out, 2 vs 3 exercises dropping out in one week, a rising vs flat pain run, kg rounding to the plate step and one band level more help.
- `comebacks` and each rule's history check against small made-up histories with known outcomes.
- A one-off script runs the rules over the imported Notion history and lists what would have fired and when, to check the thresholds against the user's real injuries before shipping. Thresholds change only after the user sees that list.
- `applyGuardrailFixes` and Undo against an in-memory database: each fix's writes, and Undo restoring them.
- Backup round-trip for version 5 and restore of a version 4 file; an API test that a version 5 snapshot is accepted.
- A check on the user's phone over adb at the end.

## Not in this spec

Push notifications, the AI coach explaining warnings (spec 6), the achievements that use deloads and comebacks (spec 7), and changing thresholds in settings.
