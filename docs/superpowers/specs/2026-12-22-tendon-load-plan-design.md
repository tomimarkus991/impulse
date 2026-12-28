# Tendon-paced load plan (roadmap 30)

## Why

Tendons adapt slower than muscle. On tendon-heavy helper exercises (straight arm raises for the
planche, wrist work) load should rise about +1 kg a month, and only while the tendon is quiet. The
normal progression bump (`workout/progression.ts`, one workout at the top of the range) is far too
fast for them.

Example: the July best on straight arm raises was higher; an August blood draw injured the tendon;
on 2026-12-21 8 kg × 10 felt good. The next step is 9 kg once 8 kg has been solid for a month.

## What the user sees

Four screens (designs shown in the brainstorm, 2026-12-22):

1. **Offer on the workout card.** "Plan slow steps for this?" with a one-line why, and
   Set up plan / Not now.
2. **Setup sheet** (from the offer or the exercise's progress page): current load, target, step,
   weeks per step, each a −/+ stepper; a line explaining the step rule and the rough date the target
   is reached; Start plan.
3. **On the workout card while a plan is active:** a "Tendon plan" chip by the name, and one of
   - **Step due:** green banner "Step up to 9 kg?" / "8 kg has been clean for 4 weeks, 7 sessions."
     with Use 9 kg / Not yet.
   - **Held:** amber banner "Staying at 8 kg" / "Left elbow pain logged on Jan 14. Next step once
     8 kg is clean again: 0 of 6 sessions so far."
   - **Waiting:** no banner (the chip only).
4. **Progress page, Tendon plan block:** load → target, step pace, a progress bar of the current
   step (the weeks part and the sessions part, the smaller of the two), "Next step 9 kg: week 2 of 4 ·
   4 of 6 clean sessions", Edit, and the plan's history ("Started at 8 kg", "Stepped to 9 kg").

## Rules

### Plan

A plan belongs to one exercise and holds: `load` (kg, the current planned load), `targetKg`,
`stepKg` (default 1), `weeksPerStep` (default 4), `loadSince` (local day the current load began).
At most one active plan per exercise.

- **Start:** the sheet opens with a "From your history" box: Best ever ("+30 kg × 6 · Mar"), Now
  (the latest workout's best set) and Estimated max now (the best Epley estimate of the last 6
  weeks; bodyweight moves count bodyweight + added kg). The prefill comes from history
  (`workout/planFromHistory.ts`):
  - **Load:** what the estimate says can be done for the bottom of the rep range (targetMin, 8
    when unset) stopping 2–3 reps short: `e1RM / (1 + (targetMin + 2.5) / 30)`, minus bodyweight
    on a bodyweight move, rounded down to the step, never below today's working kg (the heaviest
    work set logged today, or the planned rows' before set 1; on the progress page the last
    workout's). Without an estimate: today's working kg.
  - **Target:** the old best kg when it is higher than the load (at least a step above it), else
    load + 2 steps. The old best is the best set from before the last 6 weeks, and only when it
    beats the recent estimate: a best inside the 6 weeks is where the user is now.
  - **Pace:** a load below about 85% of the old best kg climbs 1 week a step, and the rule line
    says why: "You've held +30 kg before, so the climb back is quicker." Otherwise the normal
    pace (4 weeks tendon-heavy, 2 weeks otherwise). Step as before (1 kg or the exercise's load
    step; a share of the load on light tendon lifts and on added bodyweight).
  - **Test today:** with no work set of 8 reps or fewer in the last 6 weeks the estimate is a
    guess, so the sheet first shows a test: two warm-ups of 3 at about 45% and 75% of the test kg,
    then one set at the estimated 5-rep kg, "As many clean reps, stop 1 before failing". Test now
    closes the sheet and plans the warm-ups (the card's warm-up box; none once a work set is
    logged) and the test set (the next open row, adding a row when all are logged). Set up without
    a test shows the form. Once the test set is logged the next opening has enough data. On the
    progress page there is no card, so it says to do the test next workout.

  The −/+ steppers stay; nothing new is stored. `loadSince` = today. History: "Started at 8 kg".
- **Edit:** changing the load, up or down, restarts the clock (`loadSince` = today; history
  "Restarted at 7 kg").
  This is the after-injury path: lower the load, the climb starts again. Changing target, step or
  weeks keeps `loadSince`.
- **Stop plan** (in Edit): archives it; normal progression returns.
- **Reaching the target:** accepting the step that makes `load ≥ targetKg` archives the plan
  ("Reached 10 kg") and the card shows "Target reached: 10 kg" for that workout. Normal progression
  returns; a new plan with a higher target can be started.

### A clean session

A finished workout counts as a clean session for the plan when it has the plan's exercise with at
least one work set (not warm-up, not skipped) at ≥ `load` kg, and:

- every work set of the exercise at ≥ `load` reached the exercise's planned reps (`targetMin`;
  seconds for a hold; a per-side set's weaker side; skipped when `targetMin` is null), and
- no work set of the exercise is tagged `pain`, `badForm` or `failed` (`workout/setTags.ts`).
- no work set of the exercise is answered 0 in reps in reserve (spec 33,
  `2026-12-28-reps-in-reserve-design.md`); unanswered sets pass.

The workout's RPE is not checked: a hard session on other exercises must not hold the plan. The
card shows "Stop 2–3 reps short" under the exercise name instead (a tap says why), and a set taken to
failure shows up as missed reps or a `failed` tag. (Changed 2026-12-23; it was workout RPE ≤ 7.)

A workout with the exercise only below `load` neither counts nor breaks anything. An unclean
session at the load does not count and does not reset; only pain resets.

### Pain

The plan's regions are the exercise's joints (`areas`) and primary muscles, each through
`regionOf` (`workout/guardrails/regions.ts`). Secondary muscles are left out: pain in the abs should
not hold a planche lean plan. Matching pain is any pain row (`reason` null or `pain`, score > 0)
whose `regionOf` is one of them: set pain, check-in pain, injured days and body-log pain spots
alike. A body-log spot's pain day is the log's `goneOn` when it is gone (its `date` when saved as
gone with no `goneOn`), and today while the log is `ongoing`.

### Status

`count from` = the later of `loadSince` and the day after the latest matching pain.

- **Done** when `load ≥ targetKg` (only seen transiently; such a plan is archived).
- **Held** when the latest matching pain day is within the last `weeksPerStep × 7` days (an ongoing
  body log's day is today). (Such a plan could not be due anyway, since `count from` is that recent;
  held only says why.)
  Reason: "{Left elbow} pain logged on {Jan 14}" (the latest one); "{Left elbow} pain is ongoing"
  for an ongoing log. Counts are shown from `count from`.
- **Due** when not held, at least `weeksPerStep × 7` days have passed since `count from`, and at
  least 6 clean sessions are on or after `count from`.
- **Waiting** otherwise, with `weeksDone` (whole weeks since `count from`, capped at
  `weeksPerStep`) and `cleanSessions` (capped display "6 of 6").

The 6 is a constant (`CLEAN_SESSIONS = 6`), not a setting.

### On the workout

- When a workout starts (or its rows are next prefilled), an exercise with an active plan plans its
  work rows at `load`: the plan's kg replaces the routine's `targetLoadKg` and last time's kg, even
  when last time was heavier (`startingRows` would keep the heavier one).
- The progression bump (`bumpRows`) and step suggestions (`stepSuggestion`) are skipped for that
  exercise. The finish page's "Next time" line for it reads from the plan (no bump line).
- **Use 9 kg** sets `load = min(load + stepKg, targetKg)`, `loadSince` = today, history "Stepped to
  9 kg", and replaces the kg of the card's not yet logged work rows with the new load.
- **Not yet** hides the banner for this workout only; it shows again next workout while still due.
- **Guardrails:** the pain guardrail's ease-back-in fix (`easeSpot`, `workout/guardrails/easeSpot.ts`)
  leaves a plan's exercise out: the plan already paces it, and a 60 % load would put every set below
  `load`, stalling the plan without a reason shown. The warning itself still shows for the spot;
  only the plan's exercise is not cut. This is the one guardrail change in this spec.

### Offers

An offer shows on a workout card as the exercise comes up (the card holds the workout's next set
and its planned sets carry kg, before set 1), or once a work set with kg > 0 is logged, on an
exercise that has no active plan, when either:

- **Library flag:** the exercise has `tendonHeavy: true` in the library seed. Flagged for this
  spec: Straight-arm raise, Planche lean, Tuck front lever raise, Front lever raise, 90-degree front
  lever raise, Straight-Arm Dumbbell Pullover, Straight-Arm Pulldown, Standing Dumbbell Straight-Arm
  Front Delt Raise Above Head, Wrist curl, Wrist extension, Sideways wrist curl, Standing sideways
  wrist curl, Wrist pronation/supination, Wrist roller, Cable Wrist Curl, Palms-Down Wrist Curl Over
  A Bench, Palms-Up Barbell Wrist Curl Over A Bench, Seated Palm-Up Barbell Wrist Curl, Seated
  Palms-Down Barbell Wrist Curl, Seated Two-Arm Palms-Up Low-Pulley Wrist Curl, Standing Palms-Up
  Barbell Behind The Back Wrist Curl. Added 2026-12-23 from
  `docs/superpowers/research/2026-12-23-tendon-load-pacing.md`: Tuck front lever, Advanced tuck
  front lever, Pseudo planche push-up, Finger lean, False-grip hang, Finger Curls, Index finger
  plate curl. Copy: "Straight arm work loads tendons. They adapt slower
  than muscle, so add load about once a month." (wrist exercises: "Wrist work loads tendons. …").
- **After pain:** matching pain (as above, for this exercise's regions) within the last
  `OLD_PAIN_DAYS` (120, `guardrails/pain.ts`), none in the last 7 days, and no matching body log
  ongoing. Copy: "Your {left elbow} pain has cleared. Climb back slowly on this?" When both apply,
  the pain offer shows.

Set up plan opens the setup sheet. Not now dismisses that offer kind for that exercise (stored as a
history row, see Data): the flag offer for good, the pain offer until a new matching pain day after
the dismissal.

## Data

Two new tables (drizzle migration), both synced in the backup (`BACKUP_VERSION` 11 → 12; restoring
an older backup gives empty lists):

- `load_plan`: `id`, `exerciseId`, `loadKg` real, `targetKg` real, `stepKg` real,
  `weeksPerStep` int, `loadSince` text (yyyy-MM-dd), `createdAt`, `archivedAt` (null while active).
- `load_plan_event`: `id`, `exerciseId`, `planId` (null for offer dismissals), `date` (yyyy-MM-dd),
  `kind` (`started` | `restarted` | `stepped` | `reached` | `stopped` | `offer_dismissed`),
  `loadKg` real (null for dismissals), `offer` (`flag` | `pain`, only for dismissals).

The API stores the snapshot body as JSON but caps the version: `SnapshotDto.java:14` accepts 1–9
while the app already sends 11 (`backup.ts:27`), so uploads have likely been rejected since version
10 (unverified). This spec raises the cap and message to 12 and adds `loadPlans` /
`loadPlanEvents` array checks from version 12, like `SnapshotService.validate`'s other lists. An
older app ignores the new lists.

## Units

- `src/workout/loadPlan.ts` (pure): `cleanSession(...)`, `planStatus(plan, sessions, pain,
  ongoingLogs, today) → { kind: "due" | "held" | "waiting" | "done", weeksDone, cleanSessions,
  countFrom, reason? }`, `offerFor(exercise, painRows, logs, plan, dismissals, today)`,
  `stepUp(plan)`, `targetDate(plan)` (rough "around April 2027").
- `src/db/loadPlans.ts`: load the active plan per exercise, start, edit, step, stop, dismiss offer,
  history; and the session read (the exercise's finished workouts since a day, with sets, tags,
  targetMin and RPE).
- `src/workout/startRows.ts` / progression callers: take an optional plan load and skip bump and
  step suggestion when a plan is active.
- UI: `TendonPlanBanner` (offer, due, held) on the exercise card, `TendonPlanSheet` (setup / edit),
  `TendonPlanBlock` on the exercise progress page. App-wide custom icons only (`Icon.tsx`).

## Testing

- Unit: `planStatus` (due, waiting counts, held on pain and on an ongoing log, pain restarting the
  count, unclean sessions not counting and not resetting, lighter sessions ignored, unrated RPE
  passing), `cleanSession`, `offerFor` (flag, pain cleared, pain too recent, dismissed, active
  plan), `stepUp` capping at the target.
- API: snapshot version 10, 11 and 12 accepted; a version 12 body without `loadPlans` rejected.
- DB: start / edit (load change restarts, other changes keep `loadSince`) / step / reach / stop,
  dismissal, backup round trip and upgrade from version 11.
- Start rows: plan load wins over a heavier last time; no bump and no step suggestion with a plan.
- Emulator: offer on Straight-arm raise → set up → card chip; seed history for a due step → Use
  9 kg updates the rows; log pain in the elbow → held banner; progress page block and history.

## Not in this spec

Injury modes, automatic load raises, plans on reps or holds (kg only), changes to goals, other
guardrail changes, a setting for the 6 sessions or the RPE limit.
