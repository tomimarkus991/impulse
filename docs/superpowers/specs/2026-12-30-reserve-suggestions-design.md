# Next-time Suggestions From Reps in Reserve

**Date:** 2026-12-30
**Roadmap:** 35 (depends on 33, reps in reserve, and 22, progression suggestions)
**Status:** Built 2026-12-30 (mockup A, B and C picked). The finish page's held tile is a grey pause icon: the icon set has no "="

## Goal

Progression uses the per-set "How many more could you have done?" answers (spec 33, `workout_set.reserve`, 0–3 where
3 means "3+"):

- **3+ on every work set** at the top of the range is enough on its own to suggest the next harder step. It no longer
  needs a second workout.
- **Any work set with 0 left** holds the load. The bump doesn't fire, and that workout doesn't count toward a harder step.

The progression rules themselves stay as they are: ladders, band order, the kg / seconds steps and the goal's top.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| 3+ everywhere | A workout at the top where every work set was answered 3 counts alone for the step suggestion (`stepSuggestion`), like "clearly past the top" does today (`progression.ts:357`) | Roadmap: "3+ on every work set suggests the next step now" |
| 0 anywhere | A workout at the top where some work set was answered 0 doesn't bump (`bumpRows`) and doesn't count as at the top for `stepSuggestion` (it breaks the run, like a miss) | Roadmap: "any 0 holds the load". Reaching 12 with nothing left isn't a sign to add weight |
| Not answered | A set without an answer counts as before. "Every work set 3" needs every work set answered | Older workouts and skipped chips keep today's behaviour |
| Under the top | 3+ on every set but under the top changes nothing | The planned reps already ask for more. Left out (see Out of scope) |
| Holds | The same rules. The answer is the chip index for a hold too (`reserve.ts:6`) | One rule for reps and holds |
| Held line | When a bump is held by a 0, the card shows a grey line where the bump line goes: "= Same as last time — set 3 had nothing left". The finish page's "Next time" shows "Pull-up · same load next time" with that reason | So a missing bump isn't a mystery. Shown in the mockup |

## 1. Data

- `HistoryEntry` (`mobile/src/workout/types.ts:40`) gets `reserves?: (number | null)[]`, one per work set in order, like
  `rests` and `styles`. `loadHistory` (`mobile/src/db/workoutSession.ts:260`) fills it from `workout_set.reserve`.
- `TodayRun` (`progression.ts`) gets the same `reserves`, filled from today's logged work sets.
- No new columns. The reserve column exists already (`schema.ts:224`).

## 2. The rules

In `mobile/src/workout/progression.ts`:

- **`bumpRows`**: after the "every work set reached targetMax" check, return a **held** result when some work set's
  reserve is 0: `{ held: { set: <1-based index of the first 0> } }` instead of null. The callers read it as "no bump"
  plus the held line. `startRows.ts:107` builds the line with a new `heldReason`.
- **`stepSuggestion`**:
  - `atTop(e)` is false when any work set of `e` has reserve 0.
  - New helper `easy(e)`: at the top and every work set's reserve is 3.
  - `counted` takes one workout when `atTop(runs[0], CLEAR_MARGIN) || easy(runs[0])` (today's run counts alone, as now).
  - A new `OnceReason` `"easy"`. `stepReason` (`stepText.ts:17`) reads "Every set hit 12 with 3+ left" (a hold: "Every
    set hit 45 s with 3+ left"). When "past" and "easy" are both true, "past" wins.

## 3. Where it shows

- **Workout card:** the step strip (spec 22) uses the new reason text. The held line sits where the bump line goes, in
  grey (`#8e8e93`), with no Undo since nothing changed.
- **Finish page "Next time"** (`useNextTime`, `nextTime.ts`): the same, from this workout's answers. A held exercise reads
  "Pull-up · same load next time", with "Set 3 had nothing left" under it.
- **Routine editor:** only the step reason text changes.

## Out of scope

- Under the top with 3+ left (e.g. 8, 8, 8 with 3+ under "8–12"): a "go for more reps" nudge is a separate item.
- Bigger steps for lots left, an easier step after 0s (guardrails cover warnings), and runs and durations.

## Testing

- `bumpRows`: top reached with a 0 → held with the set index; top reached with 1–3 or unanswered → bump as before.
- `stepSuggestion`: one past workout at the top with 3 on every set → suggestion with `once: "easy"`. One set
  unanswered → needs 2 as before. A 0 in the newest → none, and a 0 in the older one breaks the run. Today with a 0 →
  hidden.
- `stepReason` "easy" text for reps and holds.
- `loadHistory` DB test: `reserves` follows the work sets' order and skips warm-ups.
- Emulator: log Pull-up at the top with 3+ on every set → the step strip on the next card. Log one set with 0 → the grey
  held line and the finish page line.
