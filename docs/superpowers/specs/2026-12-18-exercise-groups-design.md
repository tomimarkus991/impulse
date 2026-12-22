# Exercise Groups Design

**Date:** 2026-12-18
**Roadmap:** spec 20 (`2026-12-02-roadmap.md`)
**Status:** Built (data layer merged in `12d3fbd9`, then the UI). Mockups picked on 2026-12-18

## Goal

Save a set of exercises as a group (for example 3 physio exercises) that stays together, can be added to several routines in one go, and is changed in one place.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Link | Linked: editing a group updates every routine that has it | User picked linked |
| Per-routine changes | None. Sets, targets, rest, note and order come from the group everywhere | User picked no overrides |
| Creating | Both: "Save as group" from selected rows in the routine editor, and a Groups screen | User picked both |
| Adding | Both: "Add to routines" with checkboxes on the group's page, and a Groups tab in a routine's exercise picker | User picked both |
| Section | A group belongs to one section. Saved from a routine: the rows' section. Made on the Groups screen: Accessory, changeable there | Default; a group sits together, so it can't span sections |
| Deleting a group | Its rows stay in each routine as plain rows | Default; deleting a group shouldn't empty routines |
| Workouts | Unchanged. A workout copies rows at start, as today | kg and bands still start from last time, and the day can still change anything |

## 1. Approach

The group owns its rows, and each routine holds a **synced copy** of them. Every write to a group rewrites the matching `template_item` rows in every routine that has it.

Rejected: one "group" row in the routine that is expanded when read. Every reader of `template_item` (workout start, routine editor, target hints, warm-ups, snapshot) would have to learn to expand it. With synced copies, the workout start code doesn't change.

## 2. Data

New tables (a migration with the next free number):

- `exercise_group`: `id` text PK, `name` text, `section` text (`warmup | main | accessory`), `createdAt`.
- `exercise_group_item`: `id` text PK, `groupId`, `exerciseId`, `position`, `sets`, `targetMin`, `targetMax`, `restSec`, `note`, `supersetGroup`, `timed`. These are the same planning fields as `template_item`, without kg, bands or target-hint columns.

`template_item` gets `groupId` and `groupItemId` (text, null for plain rows). `groupItemId` ties each routine row to its group row, so a sync can keep that row's kg and bands after a reorder, or when the group has the same exercise twice. A routine's rows with the same `groupId` sit next to each other, in the group's order.

Backup: the two tables go into backup version 10 (`BACKUP_VERSION` is 9 in `mobile/src/backup/backup.ts:25`), with an upgrade step for v9 backups. The snapshot gets the two tables (`mobile/src/sync/localSnapshot.ts`) and the new columns.

Migration numbers are given at build time, in build order (specs 19, 22 and 20 each add one).

## 3. Sync rules

All in one module, `mobile/src/db/exerciseGroups.ts`. Each write runs in one transaction.

- **Edit a group** (add, remove or reorder exercises, change sets, targets, rest or note): every routine's block for that group is rewritten to match. The block keeps its position in the routine. kg and bands on existing rows stay. New rows have none, so they start from last time.
- **Edit a group row inside a routine:** this edits the group. The editor says so once per change: "Changes Physio in 3 routines".
- **Add to a routine:** the group's rows go at the end of its section, unless the routine already has that group.
- **Remove from a routine:** removes the block from that routine only.
- **Delete a group:** sets `groupId` to null on its rows everywhere and deletes the group.
- **Exercise deleted:** `removeExercise` (`mobile/src/db/exercises.ts`) also deletes its `exercise_group_item` rows, as it does its `template_item` rows. **Archived:** its group rows stay, as routine rows do today.
- **Other code that writes routine rows** goes through the same rule. A change to a group row's planning fields (exercise, sets, targets, rest, timed seconds) edits the group. kg and bands stay per routine row, as they are today. This covers:
  - the finish page's routine changes (`mobile/src/db/workoutSession.ts`, `mobile/src/workout/templateDiff.ts`). A ticked "Remove" on a group row takes the exercise out of the group, so it leaves every routine with it (decided 2026-12-18).
  - using another routine's target from a target hint (`mobile/src/db/targetHints.ts`). Keep only stamps the row.
  - the warm-up timer's seconds on timed rows
  - spec 22's Use (a harder step changes the group's exercise; add weight sets that routine row's `loadKg`)

## 4. Screens

- **Routine editor** (`mobile/app/presets/[id].tsx`): a group is one framed block (mockup option A, purple `#BF5AF2` border and tint) with a header (name, "in N routines", up/down arrows that move the whole block, ⋯ menu: Edit group, Remove from routine). Rows inside keep their arrows, which reorder within the group and stop at its edges. Selecting rows adds a purple **Group** button to the select bar (5 buttons). It opens a name sheet, then turns the rows into the group's first block. Editing a group row shows a toast once per change: "Changes Physio in 3 routines".
- **Groups screen:** an Exercises | Groups switch at the top of the exercise library. Groups are listed by section as cards (name, exercises, "in N routines"); "New" makes a group on this tab. A group's page shows its section as a chip, its rows (edited like routine rows, plus Add exercise), the routines that use it with a Remove each (removes the block from that routine), and **Add to routines**. ⋯ = Rename, Delete group. Add to routines opens a sheet with every unarchived routine and a checkbox each; ones that already have the group are ticked and locked ("Has it"). The group goes at the end of its section in each routine.
- **Exercise picker:** the same Exercises | Groups switch. Tapping a group adds its block to the routine.

The look of each was picked from mockups on 2026-12-18.

## Out of scope

- Groups inside a workout (a header on the workout card) and per-routine overrides.
- Sharing groups (spec 11 sends whole routines).

## Testing

- Pure and DB tests for `exerciseGroups.ts`: an edit reaches every routine, the block keeps its position, kg and bands on kept rows survive, adding twice does nothing, delete leaves plain rows, and a routine's own rows around the block don't move.
- Backup round trip with groups, and an upgrade from v9.
- Phone check: save as group, add to two routines from the group page, edit in one routine and see it in the other, then start a workout from each.
