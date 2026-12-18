# 1RM Estimates Design

**Date:** 2026-12-18
**Roadmap:** spec 21 (`2026-12-02-roadmap.md`)
**Status:** Designed with the user, not built. Mockup picked: option B, the small tag

## Goal

Make the estimated one-rep max visible and clearly named. The estimate already exists: `setScore` in `mobile/src/workout/progress/strength.ts:7` is Epley, (kg moved) × (1 + reps / 30). Kg moved is bodyweight + added kg − band help for bodyweight exercises, and the held kg for weighted ones. A per-side set counts its weaker side. The exercise page opens on it as the "Strength" chart, with values like "est. 82 kg" (`mobile/app/progress/[exerciseId].tsx:38`).

The progress spec rejected e1RM as a PR type (`2026-12-06-progress-design.md:20`). That stays: PRs don't change. This spec only renames the chart and shows the number on the Progress tab.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Name | "Strength" becomes "Est. 1RM" | User: name it 1RM, so it's clear what the number is |
| Progress tab | Each main-lift record card gets a small tag "1RM ≈ 114 kg" | User picked tag B over a grey line |
| Which value | The exercise's best estimate ever | A record card shows bests; the newest workout's estimate would jump around |
| Bodyweight exercises | Shown as **added kg**: the estimate minus the set's bodyweight. Pull-up +20 kg × 5 at 78 kg reads "1RM ≈ +36 kg", not "114 kg". Below zero reads as band help: "1RM ≈ −10 kg". Weighted exercises keep the total: "1RM ≈ 100 kg" | User: "+20 kg × 5 and 1RM 114 kg makes you ask how you could add 94 kg" |
| Load table (kg for 3/5/8/12 reps) | Not built | User left it out |

## 1. Exercise page

- `METRIC_LABEL.strength` becomes "Est. 1RM" (`mobile/src/workout/progress/chart.ts:9`). The metric key `strength` stays, so stored state and tests don't move.
- **Added kg for bodyweight exercises.** A new `setOneRm` in `strength.ts` returns `setScore` for an `external` exercise, and `setScore − bodyweightKg` (that set's own bodyweight, the one `setScore` used) for a `bodyweight` one. The chart's `strength` metric plots `setOneRm`, so a bodyweight change moves a session's point only by bodyweight change × reps / 30 (+20 kg × 5 reads +36.3 at 78 kg, +37.0 at 82 kg), not by the whole change. `setScore` stays as it is for its other callers.
- The value format becomes "est. +36 kg" (signed, `−` for band help) for bodyweight exercises and "est. 100 kg" for weighted ones. The change format (`CHANGE_FORMAT.strength`) is already signed and doesn't change. The chip says what the number is.

## 2. Record cards

- `RecordCards` (`mobile/src/components/progress/RecordCards.tsx`) gets an `estimates: Map<exerciseId, kg>` prop. Under the yellow PR value, a card whose exercise has an entry shows a tag, rounded to whole kg: "1RM ≈ +36 kg" for a bodyweight exercise (signed, as on the chart) and "1RM ≈ 100 kg" for a weighted one. The tag is 11 px text, `#c8c8c6` on `#3a3a39`, with 6 px corners.
- The estimate is the max `setOneRm` over the exercise's sets. It's built in `useProgress`'s `computed` memo (`mobile/src/hooks/useProgress.ts`) from `raw.sets`, which already have bodyweight filled in, plus `raw.exercises` and `raw.bands`. It's returned beside `events` and `best`, and `app/(tabs)/progress.tsx` passes it to `RecordCards`.
- No tag when the exercise has no estimate: holds, runs, sets before the first weigh-in, or a set that is all band help. The card keeps its old height in a row where no card has a tag.

## Out of scope

- An e1RM PR type, a load table, and the estimate in workouts or on the finish page.

## Testing

- `setOneRm`: Pull-up +20 kg × 5 at 78 kg gives +36 (rounded), a band set below bodyweight gives a negative number, and a weighted exercise gives the total.
- A pure test for the estimates map: best across sessions, bodyweight filled from an earlier weigh-in, nothing for a time exercise, per-side counts the weaker side.
- Phone check: the chip label, and the tag on Pull-up and Dip cards.
