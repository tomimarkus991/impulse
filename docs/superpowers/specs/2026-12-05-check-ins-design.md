# Check-ins — Design

**Date:** 2026-12-05
**Roadmap:** spec 3 of 9 (`2026-12-02-roadmap.md:25`)
**Depends on:** spec 1, workout logging

## Goal

After each workout the user records how hard it was. At the start, they can say how ready they feel with one tap. Pain is recorded per body spot and side with a 1–10 score. This works on a set, on a missed day and on a day with no workout. A missed day can be marked Injured next to Sick. The later pain-trend guardrails read everything from one place.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Readiness | 5 faces (Wrecked → Great), one optional tap at the start of a workout | User approved mockup 1. It must not slow the start of a workout |
| Effort (RPE) | 1–10 on the finish page, optional, editable later | Standard RPE scale. User approved mockup 2 (second version) |
| RPE explanation | A coloured card with a big number, a bold word and a plain sentence | The first version ("7 · Hard, 2–3 reps left") was hard to read |
| Pain score | 1–10 per spot. A new spot starts at 3 | Marking a spot stays one tap. Roadmap said 0–10; 0 means "no spot", so the row is removed |
| Pain storage | A new `pain` table for set, injured-day and rest-day pain. Spots leave the tag string | One place for the guardrails to query, easiest to change later. Rejected: score inside the tag string, and tag + synced table |
| Injured | A new day outcome next to Sick, icon 🤕. Sick gets 🤒 | User picked A out of 5 icons. The icons go on the day sheet buttons and in the calendar day corner |
| Backup | Version 3 | Spec 8 also plans v3. Whichever ships second takes v4, or both ship together as v3 |

## 1. Screens

### 1.1 Readiness card (workout screen)

- A card at the top of a new workout: "How do you feel today?", five faces 😫 😕 😐 🙂 💪, labels "Wrecked" and "Great", and a × button.
- Tapping a face saves `workout.readiness` (1–5). The card collapses into a small face in the hero subtitle.
- Tapping ×, or logging the first set, hides the card for this workout without saving.
- The card never blocks anything below it.

### 1.2 RPE (finish page)

- The first section of `FinishPage`, above "vs last time": "How hard was it?" followed by a row of ten tappable numbers, coloured green to red.
- Once a number is picked, a card below shows the big number, a word and a sentence, coloured like that number. Nothing is picked by default, and the card stays hidden until a number is.
- Saves `workout.rpe`. It can be changed later from the finished workout.

| RPE | Word | Sentence |
|---|---|---|
| 1–2 | Very easy | Barely any effort |
| 3–4 | Easy | You could have kept going for a long time |
| 5–6 | Moderate | You could have done 4–6 more reps |
| 7 | Hard | You could have done 2–3 more reps |
| 8 | Hard | You could have done 2 more reps |
| 9 | Very hard | Maybe 1 more rep |
| 10 | Max effort | Nothing left |

### 1.3 Pain picker with scores

- The existing `PainPicker` body view (muscles and joints tabs, left and right).
- Every picked spot gets a row under the body with its name, a 1–10 score row (starting at 3) and a ✕ to remove it.
- The same sheet opens from a set (pain tag), from the Injured day outcome and from "Log pain" on a day sheet.

### 1.4 Day outcomes (calendar)

- Day sheet buttons: `Didn't train`, `🤒 Sick` and `🤕 Injured` on training days. Rest days have `Rested`, `Didn't rest`, `🤒 Sick` and `🤕 Injured`.
- Injured opens the pain picker ("Where does it hurt?"). Saving stores the outcome and the spots.
- On the calendar, sick and injured days show their icon in the day's corner. The strike-through rules stay the same: a training day is struck through, a rest day is not.
- Every day sheet gets a small blue **Log pain** link. It opens the picker for that date without changing the day's outcome.

## 2. Data

### `workout` (new columns)

| Column | Type | Notes |
|---|---|---|
| `rpe` | integer, null | 1–10. Null for workouts imported from Notion and for unrated ones |
| `readiness` | integer, null | 1–5 |

### `WorkoutStatus`

Adds `"injured"` next to `"sick"` (`mobile/src/db/types.ts:32`, `mobile/src/workout/eventOutcome.ts:5`).

### `pain` (new table)

| Column | Type | Notes |
|---|---|---|
| `id` | text pk | UUID |
| `date` | text | the day it hurt (local date, `yyyy-MM-dd`) |
| `kind` | text | `muscle` \| `joint` |
| `part` | text | same keys as the current pain tags |
| `side` | text, null | `left` \| `right` \| null |
| `score` | integer | 1–10 |
| `setId` | text, null | set when the pain was marked on a set. Deleting the set deletes the row |
| `workoutId` | text, null | the workout of a set's pain, or the injured outcome row. Deleting that workout deletes the row. Null for pain logged on a day with "Log pain" |
| `note` | text, null | |

- The set's `pain` tag stays as the on/off flag (`mobile/src/workout/setTags.ts:12`). The spots leave the tag string completely and live only in `pain` rows (user choice: table only, 2026-12-05).
- Pain picked before ✓ travels in the planned-row draft (`SetDraft.pending.pain`) and becomes rows when the set is logged.
- No migration of old tags: Notion workouts have no check-ins (`mobile/src/workout/source.ts:2-4`) and the user confirmed no app set has pain spots yet. Spot strings left in a tag column are ignored on read.

### Backup and snapshot

`BACKUP_VERSION` goes to 3 (`mobile/src/backup/backup.ts:15`) and carries `rpe`, `readiness` and `pain`. Version 1 and 2 backups still import, with no pain rows. The API accepts version 3 snapshots (`api/src/main/java/com/impulse/api/dto/SnapshotDto.java:14` allows only 1–2 today).

## 3. Testing

Pure functions under `mobile/src/workout/__tests__/`, as in the existing suite:

- `rpe.test.ts`: each value 1–10 maps to the word, sentence and colour in the table above.
- `eventOutcome.test.ts`: an injured training day is struck through. An injured rest day is not. Both show the right icon.
- `pain.test.ts`: picked spots with scores → `pain` rows and back; a new spot starts at 3.
- `setTags.test.ts`: the tag column holds only tag names; spot strings are ignored on read.
- `readiness.test.ts`: the card is visible on a new workout and hidden after a face, after ×, or after the first logged set.
- `backup.test.ts`: v3 round-trips `rpe`, `readiness` and `pain`. v1 and v2 still import.
- `SnapshotControllerTest`: a v3 snapshot is accepted.

Checked by hand on the phone: readiness tap, RPE pick and edit, pain on a set with a score, Injured on a training day and on a rest day, and Log pain on a past rest day.

## Out of scope

- Pain-trend guardrails (roadmap spec for guardrails) and any charts.
- The "bending functionality" and videos leftovers from the board.
