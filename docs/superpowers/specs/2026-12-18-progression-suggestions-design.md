# Progression Suggestions Design

**Date:** 2026-12-18
**Roadmap:** spec 22 (`2026-12-02-roadmap.md`)
**Status:** Built (logic merged in `db223f7f`, then the UI). Mockups picked on 2026-12-18

## Goal

Tell the user when to move up, and make moving up one tap. Most of this exists as **the bump** (`mobile/src/workout/progression.ts:62`, progress spec 2.5). When every work set reached the top of the range last time, the next workout starts one step up: + the exercise's kg step, a lighter band, or + seconds on a hold. Reps reset to the bottom of the range. The line reads "▲ +2.5 kg — you hit 10, 10, 10 last time", with Undo. Guardrails already turn it off (`workout_exercise.guardrail.noBump`).

What's missing:

- A plain bodyweight exercise (no kg, no band) never gets a suggestion. This is the "You can try HSPU now" case.
- Nothing says it on the finish page or in the routine.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| The bump | Unchanged: 1 workout, routine untouched | User kept it; the progress spec's "preset is not changed" stands |
| New: harder step | For plain bodyweight rep or hold exercises, suggest the next harder step on the exercise's ladder. With no harder step, suggest adding weight | User picked "by how it's loaded" |
| Trigger | Every work set at the top of the range in **2** finished workouts in a row | User picked 2 in a row: one good day isn't enough for a harder move |
| Blocks | On the workout card: not while the bump is blocked for that card (the same check as `app/workout/[id].tsx:636`: a guardrail fix with `noBump` that isn't undone, or the light version). On the finish page and in the routine editor there is no next workout to read, so the suggestion is hidden while a guardrail warning from `useGuardrails` covers the exercise's areas or pattern | Same safety net as the bump. Whether `useGuardrails` exposes areas and pattern per warning is unverified; check it in the plan |
| Use | Changes today's workout **and** the routine | User picked routine too: a new exercise should stick |
| Where | Next workout's exercise card, the finish page, and the routine editor | User picked all three |
| Not yet | Hides it until 2 more qualifying workouts | Default: it comes back only on fresh evidence |

## 1. The rule

A pure function `stepSuggestion` in `mobile/src/workout/progression.ts`, beside `bumpRows`, using the same `reached` helper:

- The exercise is `reps` or `time`. Take the last 2 finished app workouts of the same routine (`HistoryEntry.presetId`) where the exercise has work sets. Both must have every work set at `targetMax` or more, with at least the planned count. A workout where the card was skipped doesn't count and doesn't reset the run.
- `loadHistory` (`mobile/src/db/workoutSession.ts`) gets a `source` field, so only `source = "app"` workouts count. Its cap of 10 entries per exercise is enough for 2.
- Those sets had no added kg and no band (shape "none").
- **Harder step:** the next step up on the exercise's ladder (`laddersFor` in `mobile/src/workout/progressions.ts`), skipping archived steps. On several ladders: one suggestion per ladder, shown as a choice.
- **Add weight**, when there's no harder step: `reps` exercises only. The suggestion is + the exercise's kg step (`loadStepKg`, else 1). A hold with no harder step gets nothing new; the bump's + seconds covers it.
- Only for workouts started from a routine, since Use writes to the routine.

## 2. Where it shows

- **Workout card:** a green-tinted strip under the header (mockup 1B, `rgba(48,209,88,0.12)`, radius 12): ▲, "Ready for Wall HSPU" with "Every set hit 12 twice" under it, then **Not yet** (grey text) and **Use** (green button). Louder than the bump line on purpose: a new exercise is a bigger change than +2.5 kg.
  - Use on a harder step changes the card's exercise through Change step (`splitForStep` in `mobile/src/workout/changeStep.ts`), not Swap, because `planSwap` resets targets and rest (`mobile/src/workout/swapExercise.ts:39-42`). It also sets the routine row's `exerciseId` to the harder step. Sets, targets and rest are kept. On a group row (spec 20), this changes the group.
  - **The routine row** is the first row in the routine with the same `exerciseId` and section, the same rule as `templateDiff.ts`. A routine with the exercise twice uses the first.
  - Use on add weight sets the card's planned kg and the routine row's `loadKg` to the step.
- **Finish page** (`mobile/src/components/workout/FinishPage.tsx`): a "Next time" section above "vs last time", in the same list style (green icon tile, line, reason under it), one line per exercise with something for next time, bumps and steps both. A bump reads "Pull-up · next time +2.5 kg" and is information only. A step reads "Pike push-up · ready for Wall HSPU" with Use, which changes the routine only.
- **Routine editor:** a marker on the row where the target hint sits today, in green: "▲ Ready for Wall HSPU", with Use / Not yet, while the suggestion stands. A row with both a target hint and a step shows the step; the hint waits.

## 3. Data

- `template_item.stepSeenAt` (text, ISO): the finish time of the newest qualifying workout when Not yet was pressed. The suggestion shows again only after 2 more qualifying workouts finish after it. The pattern follows `targetHintSeenAt`.
- Nothing new on `workout_exercise`. The workout card reads the suggestion when the rows are built, like the bump (`mobile/app/workout/[id].tsx:592`).
- The snapshot carries the new column. Backup needs no version bump, because new columns are read without one (`mobile/src/backup/backup.ts:257`).

## Out of scope

- Changing the bump, writing bumps into routines, and progression for runs and durations.
- Suggesting an easier step after misses. Guardrails cover the warning side.

## Testing

- `stepSuggestion`: needs 2 in a row; a miss or a kg or band set in between resets it; a harder step beats add weight; archived steps are skipped; holds with no harder step give nothing; a `noBump` guardrail blocks it; `stepSeenAt` hides it until 2 newer qualifying workouts.
- DB test: Use writes the routine row's `exerciseId` (or `loadKg`) and leaves the other rows alone.
- Phone check: two workouts at the top of the range on Pike push-up, then the card line, the finish page line and the routine marker.
