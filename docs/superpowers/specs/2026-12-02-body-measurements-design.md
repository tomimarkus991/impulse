# Bodyweight and Measurements — Design

**Date:** 2026-12-02, refreshed 2026-12-14 against the code at `334b2a2`
**Roadmap:** spec 8 (`2026-12-02-roadmap.md`)
**Depends on:** spec 1, workout logging (built)

## Goal

The user logs bodyweight quickly and often, and takes body measurements every few weeks through a guided flow. The flow shows exactly where the tape goes on each spot, so measurements stay comparable over months. It warns when a recent workout would inflate the numbers, and it keeps noisy numbers (afternoon weigh-ins, pumped muscles, a sloppy tape) from hiding the real trend.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Where it lives | A **Bodyweight & measurements** card at the top of the Progress tab holds Log weight, Measure and History. Nothing goes in Settings or the calendar add sheet | User choice, 2026-12-14 |
| Recent training ("pump") | Warn and let the user choose: **Remind me tomorrow** (the blue, main button) or **Measure anyway** (session flagged `pumped`, left out of "change since last") | User choice. Muscle swelling returns to baseline within about 24 h ([PubMed 28012037](https://pubmed.ncbi.nlm.nih.gov/28012037/), [J-STAGE review](https://www.jstage.jst.go.jp/article/jpfsm/8/4/8_165/_article/-char/en)). Arm-specific timing is unverified |
| Pump window | 24 h since `finishedAt` of the latest finished workout (`mobile/src/db/schema.ts:114`) | Same sources |
| Sides | Arms, forearms, thighs and calves are measured left and right separately | User choice. Side differences matter for injury prevention (see §3.6) |
| Bodyweight | A quick weigh-in from the Progress card **and** a bodyweight step inside the measurement session. A new workout starts with the latest weigh-in | User choice. Workout bodyweight is still its own field: it is taken clothed and after eating, so it is never fed back into weigh-ins |
| Body figure | Reuse `Figure` from `mobile/src/components/exercises/BodyMap.tsx` (paths in `bodyPaths.ts`, front view). Site dots, the tape and the wrong lines are drawn on top; the step screen zooms into it. Reanimated for the tape animation | User choice, 2026-12-14: "use the body we already have". `react-native-svg` is already installed (`mobile/package.json:72`), so no new dev build is needed for it |
| Weight trend | 7-day average and weekly change, not the single day | Daily weight swings with water and food |
| Storage | Local SQLite (drizzle), UUID text ids, UTC ISO times, as in spec 1. Backup and snapshot move to **v9** | Backup is at v8 today (`mobile/src/backup/backup.ts:21`) |

The figure's arms hang down, so the flexed upper arm can't be drawn bent. The tape sits on the biceps of the hanging arm, and the Flex badge and the instruction say to bend it.

## 1. Data model (mobile SQLite)

All ids are UUID text from `newId()` (`mobile/src/db/ids.ts`). All times are UTC ISO strings. A new drizzle migration in `mobile/src/drizzle/` adds the three tables.

### `weigh_in`

| Column | Type | Notes |
|---|---|---|
| `id` | text pk | |
| `at` | text | time of weighing |
| `kg` | real | 20–300, one decimal |
| `source` | text | `quick` \| `session` |
| `measurementSessionId` | text, null | set when `source = session`. Deleting the session sets this to null and keeps the weigh-in, because it is still a real bodyweight |

"Afternoon" is not stored: a weigh-in whose local time is 12:00 or later counts as afternoon (§3.5).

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
| `sessionId` | text | → `measurement_session.id`. The db has no foreign keys, so deleting a session deletes its measurements in the same transaction |
| `site` | text | a site key from §2 |
| `side` | text | `left` \| `right` \| `none` |
| `cm` | real | first reading, 5–250, one decimal |
| `cm2` | real, null | second reading from "Measure once more" (§3.2 step 6), same range |

Unique (`sessionId`, `site`, `side`). The value used everywhere is `measuredCm(row)`: the mean of `cm` and `cm2` rounded to one decimal, or `cm` when `cm2` is null. Flexed or relaxed is part of the site key (`upperArmFlexed`, `upperArmRelaxed`), not a column, so a value is always compared with the same method.

### Settings (kv-store)

- `measure.selectedSites`: JSON array of site keys, the last selection. It defaults to the sites ticked at the start (§2).
- `measure.reminderId`: id of the pending "measure tomorrow" notification, if one is scheduled.

## 2. Measurement sites

Sites are plain data in `mobile/src/measure/sites.ts`. Each entry has: `key`, `label`, `sided` (boolean), `state` (`flexed` \| `relaxed`), `defaultOn`, `instruction` (one sentence), and drawing data in the `Figure`'s coordinates (viewBox `0 0 660.46 1206.46`): the dot, the zoom box, the correct tape line and up to two wrong lines. The figure's joints (`FRONT.joints` in `bodyPaths.ts`) give anchor points, for example shoulder (441, 261) and elbow (542, 413). Adding a site means adding one entry.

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

### 3.1 Progress card

A **Bodyweight & measurements** card sits at the top of the Progress tab (`mobile/app/(tabs)/progress.tsx`), above the Body card, with a "History" link in its label row (`Label` from `src/components/progress/parts.tsx`).

- **Weight line:** the latest weigh-in ("Weight · today 08:12", "78.2 kg"), tagged "afternoon" when it is one (§3.5). Under it: "7-day avg 78.4 · −0.3/week" (§3.4). On the right, a small trend line of the 7-day average over the last 30 days. With no weigh-in, the line reads "No weigh-ins yet".
- **Buttons:** **Log weight** (blue) opens the weigh-in sheet. **Measure** (neutral) opens `/measure`.
- **Spots:** one row per measured site (latest value, left and right side by side, change since the previous non-pumped session, a chevron to that site's history). With no session yet, a single line: "Measure every few weeks to see change".
- **Last measured** date at the bottom; when a measurement is due (§3.3), it reads "Measure · 4 weeks since last" in blue instead.

### 3.2 Quick weigh-in

A sheet with a hint ("Morning, before eating, as little on as you can. Workout weight stays separate."), one kg field with − / + buttons (0.1 kg per tap), prefilled with the latest weigh-in, a "−0.2 since Sat" line against the previous weigh-in, and Save. It writes a `weigh_in` row with `source = quick` and `at` = now.

### 3.3 Measurement session

The route `app/measure.tsx`, opened from the Progress card, the "measure tomorrow" notification, or the due reminder. Full-screen steps with Back and Next and a step bar.

1. **Choose sites.** The body figure with a dot on each site, and a list with checkboxes next to it. Tapping either toggles the site. Next ("Next · 4 spots") is disabled when nothing is ticked. The selection is saved to `measure.selectedSites`.
2. **Pump check.** The app reads the latest finished workout.
   - Outside 24 h, or no workout at all: it shows "Last workout: 2 days ago" and Next.
   - Inside 24 h: "You trained 3 h ago. Muscles still hold extra fluid, so they'll measure bigger than they are. It fades within about a day." with two buttons:
     - **Remind me tomorrow 08:00** (blue) schedules a local notification for 08:00 local time the next day ("Good time to measure"), replacing any earlier one, and closes the flow. It uses a new Android channel `reminders` and `data.type = "measure"`, so the digest's cancel-by-type (`mobile/src/notifications/dailyDigest.ts:76-84`) never touches it. If permission isn't granted, it asks once. If it's still denied, an alert says "Notifications are off, so no reminder was set" and the flow closes. Tapping the notification opens `/measure`: the response listener in `app/_layout.tsx:140-150` gets a `measure` branch.
     - **Measure anyway** (neutral) continues and sets `pumped = true`.
3. **Bodyweight.** The same kg field as §3.2, prefilled with today's weigh-in (local day) if one exists. It can be skipped. At Save: if the value equals today's existing weigh-in, nothing is written. Otherwise a new `weigh_in` row with `source = session` is written, and the newest row wins.
4. **One step per site,** in top-to-bottom order:
   - The figure zooms to the site's box.
   - An animated tape (a tape-yellow band on an ellipse) wraps the correct line, with a small "here".
   - The wrong lines show dashed at about 35 % opacity, each with a small red ✕.
   - A **Flex** or **Relax** badge and the instruction sentence.
   - Input: one cm field, or Left and Right fields for sided sites. Each field shows last time's value in grey, from the latest non-pumped session. A site can be skipped, and then no row is written.
5. **Summary.** The date, "Change since 16 Nov", then each value with its change since the last non-pumped session, for example "Upper arm L 36.5 cm (+0.5)". At the top, weight and waist change side by side (§3.7). If this session is pumped, a banner says so. Two buttons: **Save** (blue) and **Measure once more** (neutral).
6. **Measure once more (optional).** The site steps run again for the same sites with empty fields, so the first numbers don't steer the second. The summary then shows the mean of the two readings. When a site's two readings differ by more than 1.0 cm, its row shows "1.4 cm apart, check the tape spot" and a **Redo** that runs that one site again (its second reading is replaced). The 1.0 cm threshold is a guess, unverified. Save stores both readings (`cm`, `cm2`).

Save writes the session, the measurements and the weigh-in in one transaction. Leaving mid-flow asks "Discard this measurement?". Nothing is saved before Save.

**Due reminder.** A measurement is due when the last non-pumped session is 28 days old or more. The Progress card then shows "Measure · 4 weeks since last" (§3.1). With no session at all, nothing is due. No notification is sent for this.

### 3.4 Weight trend (7-day average)

`weightTrend(weighIns, now)` in `src/measure/rules.ts`:

- **Average:** the mean of the weigh-ins in the last 7 local days. When that window holds both morning and afternoon weigh-ins, only the morning ones count. Hidden with fewer than 3 weigh-ins in the window.
- **Weekly change:** this window's average minus the average of the 7 days before it, under the same rules. Hidden when either window has fewer than 3.
- The 30-day trend line on the card plots the average for each day that has one.

### 3.5 Afternoon weigh-ins

A weigh-in at 12:00 local time or later is tagged "afternoon" in the card and in history. It is left out of the 7-day average when the same window has morning weigh-ins (§3.4). It still counts as the latest weight and still prefills the workout.

### 3.6 Side gap warning

A new guardrail rule `sideGapWarnings` in `mobile/src/workout/guardrails/sideGap.ts`, added to `allWarnings` (`guardrails/index.ts`), so it shows in Watch out on the Progress tab. `GuardrailInput` gets an optional `measurements` list (site, side, cm, session `at`, `pumped`).

- For each sided site: when the latest **two** non-pumped sessions both have a left/right gap of 1.0 cm or more, with the same side bigger, it raises a blue warning. Two in a row keeps one sloppy reading from firing it.
- Title "Left arm 1.2 cm smaller", reason "Two measurements in a row. A gap this size can mean one side is doing less work." No fix. It is not a start card (`startOnly` not set; it doesn't match exercises).
- The 1.0 cm threshold is a guess, unverified. The rule's wording must not claim an injury risk.

### 3.7 Weight and waist together

The summary (step 5) and the History screen show, when both changed since the last non-pumped session: "Weight −1.2 kg · Waist −2.0 cm". It shows the two numbers only, with no verdict text, because a body-fat reading is out of scope.

### 3.8 History

`app/measurements.tsx`, opened from the card's History link. A Bodyweight row (every weigh-in, newest first, afternoon ones tagged; each can be edited or deleted) and one row per site: the latest value (left and right side by side) and the change since the previous non-pumped session. Tapping a row lists every entry for that site, with pumped entries tagged and greyed. Sessions can be deleted from this list. Measurement charts are left to a later spec.

### 3.9 Workout start

`startWorkout` (`mobile/src/db/workoutSession.ts:305-322`) sets the new workout's `bodyweightKg` from the latest `weigh_in`. If there is none, it falls back to the last finished workout's `bodyweightKg`, as today. The choice is the pure `startBodyweight(latestWeighInKg, lastWorkoutKg)`.

## 4. Code layout

| Unit | Responsibility |
|---|---|
| `src/measure/sites.ts` | site data (§2) and the top-to-bottom order |
| `src/measure/rules.ts` | pure functions: `pumpStatus(lastFinishedAt, now)`, `changeSinceLast(entries, site, side)`, `orderSites(keys)`, `startBodyweight(...)`, `measuredCm(row)`, `readingsApart(cm, cm2)`, `weightTrend(weighIns, now)`, `isAfternoon(at)`, `measureDue(sessions, now)`, `sessionWeighIn(todayKg, enteredKg)` |
| `src/db/measurements.ts` | read and write weigh-ins and measurement sessions, one transaction per save. Every writer calls `markDataChanged()` (`src/sync/upload`), as `src/db/bodyLog.ts` does |
| `src/workout/guardrails/sideGap.ts` | the side gap rule (§3.6) |
| `src/components/measure/MeasureFigure.tsx` | wraps `Figure` with the site dots, zoom, tape and wrong lines (Reanimated) |
| `src/components/measure/*Step.tsx`, `WeighInSheet.tsx` | one component per flow step, and the weigh-in sheet |
| `src/components/progress/MeasureCard.tsx` | the Progress card (§3.1) |
| `app/measure.tsx`, `app/measurements.tsx` | flow and history routes |
| `src/notifications/measureReminder.ts` | the "measure tomorrow" reminder (schedule, cancel, channel) |
| `src/backup/backup.ts`, `src/backup/fileBackup.ts` (`TABLES` at `:105-119`), `src/sync/localSnapshot.ts` | v9 types, parsing, restore order and the snapshot builder (§5) |

## 5. Backup and sync (v9)

v9 = every v8 list + `weighIns`, `measurementSessions` and `measurements`.

- **Mobile:** `BACKUP_VERSION` becomes 9, and `Backup.sourceVersion` gains `9` (`mobile/src/backup/backup.ts:21`, `:41`). The version check (`:505-515`) accepts 9. Measurement lists are read for v9 only (`data.version >= 9`, next to `bodyLogs` at `:539`); older backups restore with them empty. Invalid rows are rejected the same way as other rows. The three tables are added to `TABLES` (`fileBackup.ts:105-119`) after their parents (`measurement_session` before `measurement` and `weigh_in`) and to `buildLocalSnapshot` (`localSnapshot.ts`).
- **Restore:** cancels the pending measure reminder by `measure.reminderId` and removes the key, next to `clearRestTimer()` (`fileBackup.ts:123`).
- **API:** `SnapshotDto.version` accepts 1–9, with its message updated (`api/src/main/java/com/impulse/api/dto/SnapshotDto.java:14`). `SnapshotService` (`:100-111`) gets one more check: version ≥ 9 requires `weighIns`, `measurementSessions` and `measurements` arrays. A missing list gets 400. The body is stored as is and returned unchanged.

## 6. Testing

**Jest (pure):**
- `sessionWeighIn`: an unchanged value writes nothing, a changed value writes a row
- `pumpStatus`: 23 h 59 m is pumped, 24 h is not, and no workout is not pumped
- `changeSinceLast`: skips pumped sessions, handles a first entry, keeps left and right separate, uses `measuredCm`
- `measuredCm` and `readingsApart`: one reading, two readings, rounding, the 1.0 cm edge
- `orderSites`
- `startBodyweight`: weigh-in first, then the workout fallback, then null
- `weightTrend`: fewer than 3 hides it, afternoon ones dropped only when mornings exist, weekly change, local-day windows
- `isAfternoon`: 11:59 and 12:00 local
- `measureDue`: 27 and 28 days, pumped sessions ignored, no session
- `sideGapWarnings`: one session doesn't fire, two in a row fire, sides flipping doesn't fire, pumped skipped
- backup v9 parse, v1–v8 restore with empty measurement lists, invalid measurement rows

**API:** version 9 is accepted and returned unchanged; a v9 body missing a measurement list gets 400; version 10 gets 400.

**On the phone:** the figure, zoom and tape animation, the reminder firing at 08:00, a Discard mid-flow, Measure once more with a Redo, and a backup and restore with measurements.

## Out of scope

Progress photos, body-fat estimates, measurement charts, imperial units, a daily weigh-in reminder, back-view sites, and food and water targets from the weight trend (roadmap spec 10).
