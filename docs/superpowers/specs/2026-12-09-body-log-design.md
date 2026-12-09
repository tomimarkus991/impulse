# Body log — Design

**Date:** 2026-12-09
**Depends on:** Check-ins (`2026-12-05-check-ins-design.md`) for the `pain` table and the pain picker. Guardrails (`2026-12-08-guardrails-design.md`) for the pain rule. Daily notifications (`2026-10-08-daily-notifications-design.md`) for local notifications.

## Goal

Log pain or a weird feeling that has nothing to do with a workout: "cracked my neck, it hurt for 6 hours, gone the next day", or "lifted a box and my lower back hurts". A log records where, how much, what caused it, and whether it is still there. Ongoing pain feeds the guardrails until it is marked gone; the app asks about it until then. A Body section on Progress shows each spot's history.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Entry point | A "Log pain or a feeling" row in the + Add sheet, under the routines, for the selected date. The day sheet's existing **Log pain** opens the same sheet, except on an injured day, where it still edits the injury's spots | User picked B over a calendar header button |
| What a log holds | Kind (pain / feels off), spots, a score per spot for pain, a cause, a note, still there or gone, and how long it lasted | User asked for all four of cause, duration, pain vs feeling, easy entry |
| Causes | Cracked a joint, Lifting, Chores, Slept wrong, Sport, Don't know. One per log, optional | Mockup approved |
| How long it lasted | Minutes, Hours, A day, Days. Rough choices, not exact times | Mockup approved |
| Storage | A new `body_log` table, one row per log. Its spots stay in `pain` with a new `logId` | One log covers several spots, so "It's gone" closes them in one tap. The guardrails keep reading one table |
| Guardrails | Ongoing pain counts as today's pain every day until marked gone. Gone logs and feels-off logs never warn | User chose yes (2026-12-09) |
| Calendar marker | 🩹 bottom-left on the day a log started. 🤒 / 🤕 keep the top-right corner | User asked to include it. Marking every ongoing day would fill the calendar |
| Reminder | A local notification at the daily digest time (10:00 by default) on day 1, 3 and 7 after the log, then weekly, until it is gone. One per day for all ongoing logs | User approved the schedule (2026-12-09) |
| Charts | A Body section on Progress and a spot page | User asked to include it |
| Old Log pain rows | Rows from before this spec (no `logId`) keep working as they do; no migration | They have no cause or status to fill in |

## 1. Screens

### 1.1 Entry points

- **+ Add sheet** (`mobile/src/components/calendar/addSheet/AddView.tsx`): under the routines and the "or" divider, a row with 🩹, "Log pain or a feeling" and the hint "Neck, after lifting a box…". It opens the log sheet for the sheet's date (`AddSheet.tsx:48`). Under the row, the date's **log list** (below) shows, so a day with no event still shows its logs.
- **Day sheet** (`mobile/src/components/calendar/event/EditEventModal.tsx:435`): **Log pain** opens the new log sheet instead of `DayPainSheet`, except on an injured day: there it keeps opening `DayPainSheet` with the outcome's `workoutId` to edit the injury's spots (`EditEventModal.tsx:457-466`), so the same pain isn't stored twice. Under the action chips, the day's **log list** shows.
- **Log list** (`mobile/src/components/bodyLog/DayLogList.tsx`, shared by both sheets): "Logged this day" lists the logs that started that day; "Still there" lists every ongoing log that started before that day. Each row reads "🤕 Neck 5 · Cracked a joint" with "Since yesterday" / "Lasted ~6 hours · gone" under it. An ongoing row has an **It's gone** button; tapping a row opens the log sheet to edit it, with a Delete at the bottom. Old Log pain rows (no `logId`, no `workoutId`) for that date show as one row "🤕 Neck 4, Left wrist 2 · logged before" that opens `DayPainSheet` for them as it does now, so they stay editable.
- The Injured day outcome keeps `DayPainSheet` as it is.

### 1.2 Log sheet (`mobile/src/components/bodyLog/BodyLogSheet.tsx`)

Top to bottom:

1. Title "What did you feel?" and a segmented control **🤕 Pain** / **〰️ Feels off**.
2. **Where**: the existing `PainPicker` body view. In Pain mode each spot has its 1–10 score row (starting at 3, as now). In Feels off mode a spot row shows its name and "no score".
3. **What happened?**: the six cause chips; one or none picked. A one-line **Note** field under them.
4. **Is it still there?**: **Still there** / **Gone**. Still there is the default for a log on today, Gone for a log on a past day. With Gone, **How long did it last?** shows the four duration chips (none picked is allowed).
5. **Save** (green). Disabled until at least one spot is picked.

Switching Pain → Feels off keeps the spots and drops their scores; switching back gives each spot 3.

### 1.3 It's gone

Tapping **It's gone** (day sheet or notification) opens a small sheet: "How long did it last?" with the four chips and **Save**. Saving sets the log to gone, `goneOn` to today and `lasted` to the pick.

### 1.4 Calendar marker

A day whose date has a body log (by `body_log.date`) shows 🩹 bottom-left in the week view (above the routine) and the month view. It is drawn on the day cell, not on `CalendarEvent`, because a day with a log may have no event. Sick and injured keep the top-right corner (`mobile/src/components/calendar/CalendarEvent.tsx:28`).

### 1.5 Reminder notification

- Title "Is your neck still sore?"; with two or more ongoing logs, "Neck and left wrist still sore?" (up to two spot names, then "+N"). Body: "Neck 5 since yesterday · cracked a joint" for one log, "2 things still logged as there" for more.
- Days: 1, 3 and 7 days after the log's date, then every 7 days, at the daily digest time (10:00 unless changed in Settings; `DIGEST_HOUR`, `mobile/src/notifications/digest.ts:4`). The days of all ongoing logs merge, so there is at most one reminder per day.
- Buttons **It's gone** and **Still there** via a notification category. It's gone opens the app on the It's gone sheet for the oldest ongoing log; Still there dismisses. Tapping the notification body opens the day sheet for today.
- Scheduled like the digest: a pure function builds the list of reminder dates from ongoing logs over a 30-day window; on app start and after any body log change, all reminders (`data.type = "body-log-reminder"`) are cancelled and rebuilt. Uses the existing notification permission.
- **Unverified:** whether adding a notification category needs a new native build. If the buttons can't ship, the notification ships without them and tapping it opens the day sheet, where It's gone already sits.

### 1.6 Body section (Progress tab)

- In `mobile/app/(tabs)/progress.tsx`, directly under Watch out (`WatchOutCard`, line 62) and above `ProgressTabCard`: "Body · N spots", shown only when N > 0.
- One row per spot with a pain row (any source: set, injured day, body log) or a feels-off body log in the last 8 weeks. The row shows the spot name, a red "still there" badge when it has an ongoing log, a mini chart of its last scores and a ›. Ongoing spots first, then by latest date.
- Skip-reason rows (`protect`, and `off` on a skipped exercise) are left out: they are not something the user felt.

### 1.7 Spot page (`mobile/app/progress/body/[spot].tsx`)

- "‹ Progress", the spot name as title.
- **Last 8 weeks** chart: one bar per day the spot hurt (the day's highest score), coloured with `painInfo(score).color` (`mobile/src/workout/pain.ts:61`). An ongoing log's bar is drawn outlined, not filled, with its score above it. A feels-off log is a small blue ring on the baseline. A dashed line at 6 labelled "6 · warns" (the guardrail `HIGH`, `mobile/src/workout/guardrails/pain.ts:6`). Tapping a bar shows date, score and source (workout name, or the cause).
- **Logs**: every row in the window, newest first: "9 Dec · 5 · Cracked a joint" with "Still there" or "Lasted hours"; workout pain reads "4 Dec · 3 · Pull workout". Body log rows open the log sheet.
- **Causes**: "Cracked a joint ×2 · Slept wrong ×1", from body logs only; hidden when none has a cause.

## 2. Data

### `body_log` (new table)

| Column | Type | Notes |
|---|---|---|
| `id` | text pk | UUID |
| `date` | text | local day it started, `yyyy-MM-dd` |
| `kind` | text | `pain` \| `off` |
| `cause` | text, null | `joint_crack` \| `lifting` \| `chores` \| `slept` \| `sport` \| `unknown`; null when none picked |
| `note` | text, null | |
| `status` | text | `ongoing` \| `gone` |
| `lasted` | text, null | `minutes` \| `hours` \| `day` \| `days`; only when gone |
| `goneOn` | text, null | `yyyy-MM-dd` it was marked gone; null when saved as gone at creation |

### `pain` (new column)

| Column | Type | Notes |
|---|---|---|
| `logId` | text, null | the body log this spot belongs to. No foreign key (the table has none today): deleting or editing a log deletes and re-inserts its `pain` rows in the same transaction, like `saveDayPain` (`mobile/src/db/pain.ts`) |

- `painRows` (`mobile/src/workout/pain.ts:77`) gets an optional `logId` in its `link`.
- A body log's spots are `pain` rows with `date` = the log's date, `logId` set, `setId`, `workoutId` and `workoutExerciseId` null. Pain logs store `reason = "pain"` and the score; feels-off logs store `reason = "off"` and score 0, as skipped exercises already do (`mobile/src/workout/pain.ts:16`, `painRows` line 77).
- `dayWhere` (`mobile/src/db/pain.ts:120`) must exclude rows with a `logId`, so `DayPainSheet` and old Log pain rows never load or delete a log's spots.
- Drizzle migration under `mobile/src/drizzle/` (`drizzle.config.ts`), applied on existing installs like the guardrails migration (commit `0247804`).

### Guardrails

- `loadGuardrailPain` (`mobile/src/db/guardrails.ts:79`) left-joins `body_log` on `logId` and drops rows whose log is `gone`. `PainRow` (`mobile/src/workout/guardrails/types.ts:8`) and `toPainRow` (`storeHelpers.ts:52`) gain `ongoing: boolean` and `cause: string | null`; the row keeps its real `date` (the day the log started).
- "Ongoing counts as today" lives in the pure layer, not the loader, so it uses `GuardrailInput.now` and is covered by the pure tests. In `painWarnings` (`mobile/src/workout/guardrails/pain.ts:22`), only the **high** check changes: a spot with an ongoing row counts as scored `max(ongoing scores)` today, so it is in the 7-day window every day until marked gone.
- The **rising** check uses real dated sessions only. An ongoing log is one session on its start date, so it can't make "2 → 4 → 5 rising" fire again every day.
- `pastTimes.ts:124-137` replays `painWarnings` on past dates. There an ongoing row counts only on its start date (no carry-forward), because the loader can't know when it was still there on a past day; a log marked gone is dropped from replays too. Mechanism: `painWarnings` takes an option `{ carryOngoing }` (default true) and `pastTimes` passes false.
- `PainSession` (`history.ts:72`) carries the earliest ongoing date and its cause for the spot, so the reason line for a high warning from an ongoing log reads "Still there since 8 Dec · lifting" instead of "Scored 6 on 8 Dec" (no cause: "Still there since 8 Dec"). It uses that line only when the ongoing score equals the high score; when workout pain in the last 7 days scored higher, it keeps "Scored 7 on 5 Dec".
- `off` rows are already skipped (`history.ts:75`).
- A body log has no exercises, so its warning has no skip fix unless workout pain on the same spot supplies exercises (`guardrails/pain.ts:52`), as today.

### Backup and snapshot

`BACKUP_VERSION` goes to 6 (`mobile/src/backup/backup.ts:18`) and carries `body_log` and `pain.logId`. Versions 1–5 still import, with no body logs and `logId` null. `restoreBackup`'s `TABLES` (`mobile/src/backup/fileBackup.ts:103`) gets `body_log` before `pain`, so a restore wipes and re-inserts logs with their spots; it is the only restore path. The local snapshot (`mobile/src/sync/localSnapshot.ts`) includes `body_log`. The API accepts version 6 (`api/src/main/java/com/impulse/api/dto/SnapshotDto.java:14`, now 1–5).

## 3. Testing

Pure functions under `mobile/src/**/__tests__/`, as in the existing suite:

- `bodyLog.test.ts`: a pain log → one `body_log` row and one `pain` row per spot with `logId`; a feels-off log stores `reason = "off"` and score 0; switching kind keeps spots; marking gone sets `status`, `goneOn` and `lasted`.
- `pain.test.ts`: `dayWhere` leaves out rows with a `logId`.
- `guardrails/__tests__`: an ongoing log scored 6 eight days ago warns today; the same log marked gone does not warn; a feels-off log never warns; the reason line reads "Still there since …"; workout pain 2 → 4 plus an ongoing log scored 5 eight days ago is not "rising"; a past-times replay counts the ongoing log only on its start date.
- `DayLogList`/injured: on an injured day Log pain opens `DayPainSheet`; old Log pain rows show as the "logged before" row.
- `bodyLogReminders.test.ts`: reminder dates for a log on day 0 are days 1, 3, 7, 14, 21, 28 at 10:00; two ongoing logs merge into one per day; a gone log has none; the title lists up to two spots, then "+N".
- `bodySpots.test.ts`: the Body section's rows from mixed set, injured and body-log rows; skip-reason rows left out; ongoing first.
- `backup.test.ts` / `fileBackup.test.ts`: v6 round-trips `body_log` and `logId` through `restoreBackup`; v1–v5 still import.
- `guardrailsDb.test.ts` (real database): ongoing and gone logs through `loadGuardrailPain`.
- `SnapshotControllerTest`: a v6 snapshot is accepted.

Checked on the phone over adb: log from the + Add sheet, from a day's Log pain, a feels-off log, It's gone from the day sheet and from the notification, the 🩹 marker in week and month views, the Body section and a spot page.

## Out of scope

- Logging a cause or duration on workout set pain.
- Changing the Injured day outcome or `DayPainSheet`.
- Any server-side processing of body logs beyond accepting the snapshot.
