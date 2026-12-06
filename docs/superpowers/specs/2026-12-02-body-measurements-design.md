# Bodyweight and Measurements — Design

**Date:** 2026-12-02
**Roadmap:** spec 8 of 9 (`2026-12-02-roadmap.md`)
**Depends on:** spec 1, workout logging (branch `feat/workout-logging`)

## Goal

The user logs bodyweight quickly and often, and takes body measurements every few weeks through a guided flow. The flow shows exactly where the tape goes on each spot, so measurements stay comparable over months. It warns when a recent workout would inflate the numbers.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Recent training ("pump") | Warn and let the user choose: measure anyway (session flagged `pumped`, left out of "change since last" by default) or get a reminder the next morning | User choice A. Muscle swelling returns to baseline within about 24 h ([PubMed 28012037](https://pubmed.ncbi.nlm.nih.gov/28012037/), [J-STAGE review](https://www.jstage.jst.go.jp/article/jpfsm/8/4/8_165/_article/-char/en)). Arm-specific timing is unverified |
| Pump window | 24 h since `finishedAt` of the latest finished workout (`mobile/src/db/schema.ts:69-70`) | Same sources |
| Sides | Arms, forearms, thighs and calves are measured left and right separately | User choice A. Side differences matter for injury prevention |
| Bodyweight | A quick weigh-in (one tap from the calendar) **and** a bodyweight step inside the measurement session. The workout start sheet prefills the latest weigh-in | User choice A. Replaces the per-session prefill named in the roadmap |
| Visuals | A front-facing body figure drawn with `react-native-svg` (new dependency) and animated with Reanimated (already at `mobile/package.json:56`) | User choice A. No artwork files, works in light and dark mode |
| Storage | Local SQLite (drizzle), UUID text ids, UTC ISO times, the same as spec 1. Backup and snapshot move to v3 | Same as `2026-12-02-workout-logging-design.md` decisions |

## 1. Data model (mobile SQLite)

All ids are UUID text from `randomUUID()`. All times are UTC ISO strings.

### `weigh_in`

| Column | Type | Notes |
|---|---|---|
| `id` | text pk | |
| `at` | text | time of weighing |
| `kg` | real | 20–300, one decimal |
| `source` | text | `quick` \| `session` |
| `measurementSessionId` | text, null | set when `source = session`. Deleting the session sets this to null and keeps the weigh-in, because it is still a real bodyweight |

### `measurement_session`

| Column | Type | Notes |
|---|---|---|
| `id` | text pk | |
| `at` | text | |
| `pumped` | int boolean | true when the user chose "Measure anyway" inside the 24 h window |
| `hoursSinceWorkout` | real, null | copied when measuring. Null if no finished workout exists |
| `note` | text, null | |

### `measurement`

| Column | Type | Notes |
|---|---|---|
| `id` | text pk | |
| `sessionId` | text | → `measurement_session.id`. The db has no foreign keys, so deleting a session deletes its measurements in the same transaction (the pattern in `mobile/src/db/workouts.ts:40-49`) |
| `site` | text | a site key from §2 |
| `side` | text | `left` \| `right` \| `none` |
| `cm` | real | 5–250, one decimal |

Unique (`sessionId`, `site`, `side`). Flexed or relaxed is part of the site key (`upperArmFlexed`, `upperArmRelaxed`), not a column, so a value is always compared with the same method.

### Settings (kv-store)

- `measure.selectedSites`: JSON array of site keys, the last selection. It defaults to the sites ticked at the start (§2).
- `measure.reminderId`: id of the pending "measure tomorrow" notification, if one is scheduled.

## 2. Measurement sites

Sites are plain data in `mobile/src/measure/sites.ts`. Each entry has: `key`, `label`, `sided` (boolean), `state` (`flexed` \| `relaxed`), `defaultOn`, `instruction` (one sentence), and drawing data: the zoom box, the correct tape line and up to two wrong lines on the figure. Adding a site means adding one entry.

Placement follows the ISAK girth standard. The exact wording of each instruction must be checked against the ISAK manual ("International Standards for Anthropometric Assessment", girths section) before release. Until then it is unverified.

| Key | Label | Sided | State | On at start | Where the tape goes (correct) | Faded wrong spot |
|---|---|---|---|---|---|---|
| `chest` | Chest | no | relaxed, after a normal breath out | yes | at nipple level, level all round | under the armpits, tilted |
| `waist` | Waist | no | relaxed, after a normal breath out | yes | at the navel | at the lowest ribs; on the hip bones |
| `upperArmFlexed` | Upper arm (flexed) | yes | flexed and tensed | yes | at the biggest point of the flexed biceps | near the elbow; in the armpit |
| `forearm` | Forearm | yes | relaxed, hand open, palm up | yes | at the biggest point below the elbow | at the wrist |
| `neck` | Neck | no | relaxed | no | just below the larynx | over the larynx |
| `shoulders` | Shoulders | no | relaxed, arms hanging | no | around the widest point of the shoulders | under the armpits |
| `upperArmRelaxed` | Upper arm (relaxed) | yes | relaxed, arm hanging | no | halfway between shoulder tip and elbow | at the biggest point when flexed |
| `hips` | Hips | no | relaxed, feet together | no | at the widest point of the buttocks | at the hip bones |
| `thigh` | Thigh | yes | relaxed, weight on both legs | no | halfway between hip crease and knee | just above the knee |
| `calf` | Calf | yes | relaxed, weight on both legs | no | at the biggest point | at the ankle |

The flow orders the selected sites from top to bottom: neck, shoulders, chest, upper arm flexed, upper arm relaxed, forearm, waist, hips, thigh, calf.

## 3. Flows

### Quick weigh-in

A "Weight" row at the top of the calendar's existing add sheet (`AddSheet`, opened from `mobile/app/(tabs)/index.tsx`) opens a sheet with one kg input, prefilled with the latest weigh-in, and Save. It writes a `weigh_in` row with `source = quick`.

### Measurement session

The flow starts from Settings → Measure, as the route `app/measure.tsx`. It has full-screen steps with Back and Next.

1. **Choose sites.** The body figure has a dot on each site, and a list below it has checkboxes. Tapping either toggles the site. Next is disabled when nothing is ticked. The selection is saved to `measure.selectedSites`.
2. **Pump check.** The app reads the latest finished workout.
   - Outside 24 h, or no workout at all: it shows "Last workout: 2 days ago" and Next.
   - Inside 24 h: it shows "You trained 3 h ago, so muscles will measure bigger than they are" with two buttons.
     - **Measure anyway** continues and sets `pumped = true`.
     - **Remind me tomorrow** schedules a local notification for 08:00 local time the next day ("Good time to measure"), replacing any earlier one, and closes the flow. It uses a new Android channel `reminders` and `data.type = "measure"`, so the digest's cancel-by-type (`mobile/src/notifications/dailyDigest.ts:48-56`) never touches it. If permission isn't granted, it asks once. If it's still denied, an alert says "Notifications are off, so no reminder was set" and the flow closes. Tapping the notification opens `/measure` (a new response listener in `app/_layout.tsx`).
3. **Bodyweight.** A kg input, prefilled with today's weigh-in (local day) if one exists. It can be skipped. At Save: if the value equals today's existing weigh-in, nothing is written. Otherwise a new `weigh_in` row with `source = session` is written, and the newest row wins.
4. **One step per site,** in the top-to-bottom order:
   - The figure zooms to the site's box.
   - An animated tape (a tape-coloured band drawn on an ellipse) wraps the correct line.
   - The wrong lines show dashed at about 30 % opacity, with a small ✕.
   - A **Flex** or **Relax** badge and the instruction sentence show.
   - Input: one cm field, or Left and Right fields for sided sites. Each field shows last time's value in grey, from the latest non-pumped session. A site can be skipped, and then no row is written.
5. **Summary.** Each measured value shows with its change since the last non-pumped session, for example "Upper arm L 36.5 cm (+0.5)". If this session is pumped, a banner says so. Save writes the session, the measurements and the weigh-in in one transaction.

Leaving mid-flow asks "Discard this measurement?". Nothing is saved before step 5.

### History

Settings → Measurements history has a Bodyweight row (every weigh-in, newest first; each can be edited or deleted) and one row per site: the latest value (left and right side by side) and the change since the previous non-pumped session. Tapping a row lists every entry for that site, with pumped entries tagged. Charts are left to spec 4. Sessions can be deleted from this list.

### Workout start sheet

`loadStartDefaults` (`mobile/src/db/workoutSession.ts:80`) prefills `bodyweightKg` from the latest `weigh_in`. If there is none, it falls back to the last finished workout's `bodyweightKg`, as today.

## 4. Code layout

| Unit | Responsibility |
|---|---|
| `src/measure/sites.ts` | site data (§2) and the top-to-bottom order |
| `src/measure/rules.ts` | pure functions: `pumpStatus(lastFinishedAt, now)`, `changeSinceLast(entries, site, side)`, `orderSites(keys)`, `startBodyweight(latestWeighIn, lastWorkoutKg)` |
| `src/db/measurements.ts` | read and write weigh-ins and measurement sessions, in one transaction per save |
| `src/components/measure/BodyFigure.tsx` | SVG figure, site dots, zoom, tape and wrong-line animation (Reanimated) |
| `src/components/measure/*Step.tsx` | one component per flow step |
| `app/measure.tsx`, `app/measurements.tsx` | flow and history routes |
| `src/notifications/measureReminder.ts` | the "measure tomorrow" reminder (schedule, cancel, channel) |
| `src/backup/backup.ts`, `src/backup/fileBackup.ts` (`TABLES` at `:78-88`), `src/sync/localSnapshot.ts:16-48` | v3 types, parsing, restore order and the export/upload builder (§5) |
| every writer in `src/db/measurements.ts` | calls `markDataChanged()` after each save or delete, as the existing writers do (`src/db/workoutSession.ts:5`) |

`react-native-svg` is a native module, so it needs a new dev build (`npm run android`) before the flow can run on the phone.

## 5. Backup and sync (v3)

v3 = every v2 list + `weighIns`, `measurementSessions` and `measurements`.

- **Mobile:** `BACKUP_VERSION` becomes 3, and `Backup.sourceVersion` becomes `1 | 2 | 3` (`mobile/src/backup/backup.ts:16-31`). Parsing accepts 1, 2 and 3 (`:298`). Workout lists are read for v2 **and** v3 (today only v2, `:305-316`). Measurement lists are read for v3 only; v1 and v2 restore with them empty. Invalid rows are rejected the same way as spec 1 rows. The three tables are added to `TABLES` (`fileBackup.ts:78-88`) and to the snapshot builder (`localSnapshot.ts:16-48`).
- **Restore:** cancels the pending measure reminder by `measure.reminderId` and removes the key, next to `clearRestTimer()` (`fileBackup.ts:92`).
- **API:** `SnapshotDto.version` accepts 1–3, with its comment and messages updated (`api/src/main/java/com/impulse/api/dto/SnapshotDto.java:11-14`). The list check at `SnapshotService.java:93` (against `V2_LISTS`, `:45-47`) runs for version ≥ 2, and v3 also requires the three measurement lists. A missing list gets 400. The body is stored as is (`:68`) and returned unchanged.

## 6. Testing

**Jest (pure):**
- step 3 weigh-in rule: unchanged value writes nothing, a changed value writes a row
- `pumpStatus`: 23 h 59 m is pumped, 24 h is not, and no workout is not pumped
- `changeSinceLast`: skips pumped sessions, handles a first entry, and keeps left and right separate
- `orderSites`
- `startBodyweight`: weigh-in first, then the workout fallback, then null
- backup v3 parse, v1 and v2 restore, and invalid measurement rows

**API:** version 3 is accepted and returned unchanged; a v3 body missing a v2 list or a measurement list gets 400; version 4 gets 400.

**On the phone:** the figure and animations in light and dark mode, the reminder firing at 08:00, a Discard mid-flow, and a backup and restore with measurements.

## Out of scope

Progress photos, body-fat estimates, measurement charts (now in this spec's roadmap row, not designed yet), imperial units, a daily weigh-in reminder, and back-view sites.
