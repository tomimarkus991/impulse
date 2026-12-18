import { and, eq, inArray, ne } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import {
  restoreGroupSnapshotTx,
  snapshotGroupTx,
  syncGroupsTx,
  updateRoutineRowTx,
  type GroupSnapshot,
} from "./exerciseGroups";
import { targetHint, type TargetHint } from "../workout/targetHint";
import { rowKind } from "../workout/timedRows";
import type { SelectTemplateItem, SelectWorkoutExercise } from "./types";
import { exercisesTable, presetsTable, templateItemsTable, workoutExercisesTable } from "./schema";

/** A routine item whose exercise got a newer target in another routine. See workout/targetHint. */
export type ItemTargetHint = {
  itemId: string;
  exerciseId: string;
  section: string;
  hint: TargetHint;
};

/**
 * The routine's items that another routine (not archived) changed more recently, with that change.
 * The same exercise counts only in the same section: a warm-up's reps aren't a main set's.
 */
export const loadTargetHints = (presetId: number): ItemTargetHint[] => {
  const own = db
    .select({ item: templateItemsTable, kind: exercisesTable.kind })
    .from(templateItemsTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
    .where(eq(templateItemsTable.presetId, presetId))
    .all();
  if (!own.length) return [];
  const others = db
    .select({
      presetId: templateItemsTable.presetId,
      presetTitle: presetsTable.title,
      exerciseId: templateItemsTable.exerciseId,
      section: templateItemsTable.section,
      timed: templateItemsTable.timed,
      targetMin: templateItemsTable.targetMin,
      targetMax: templateItemsTable.targetMax,
      targetChangedAt: templateItemsTable.targetChangedAt,
    })
    .from(templateItemsTable)
    .innerJoin(presetsTable, eq(presetsTable.id, templateItemsTable.presetId))
    .where(
      and(
        ne(templateItemsTable.presetId, presetId),
        eq(presetsTable.archived, false),
        inArray(
          templateItemsTable.exerciseId,
          own.map(o => o.item.exerciseId)
        )
      )
    )
    .all();
  return own.flatMap(({ item, kind }) => {
    const hint = targetHint(
      rowKind(kind, item.timed),
      item,
      others.filter(
        o =>
          o.exerciseId === item.exerciseId && o.section === item.section && o.timed === item.timed
      )
    );
    return hint
      ? [{ itemId: item.id, exerciseId: item.exerciseId, section: item.section, hint }]
      : [];
  });
};

/** "Keep": this item's hint stays away until the other routine changes its target again. */
export const keepTargetHint = (itemId: string, hint: TargetHint) => {
  db.update(templateItemsTable)
    .set({ targetHintSeenAt: hint.changedAt })
    .where(eq(templateItemsTable.id, itemId))
    .run();
  markDataChanged();
};

/**
 * "Use 20" in the routine editor: the item takes the other routine's target (and a new stamp). A
 * group row's target is the group's: every routine with the group takes it.
 */
export const applyTargetInRoutine = (itemId: string, hint: TargetHint) => {
  db.transaction(tx =>
    syncGroupsTx(tx, [
      updateRoutineRowTx(tx, itemId, { targetMin: hint.targetMin, targetMax: hint.targetMax }),
    ])
  );
  markDataChanged();
};

/** What "Use 20" in a workout changed, for its Undo. */
export type UsedTarget = {
  item: SelectTemplateItem;
  we: Pick<SelectWorkoutExercise, "id" | "targetMin" | "targetMax" | "plannedDrafts">;
  /** A group row's group, every routine's copy included, as it was */
  group?: GroupSnapshot;
};

/**
 * "Use 20" in a workout: today's exercise and the routine's item take the other routine's target,
 * and the planned rows not logged yet take `plannedDrafts` (see retargetRows). Returns the rows as
 * they were, for Undo.
 */
export const applyTargetInWorkout = (
  we: Pick<SelectWorkoutExercise, "id" | "targetMin" | "targetMax" | "plannedDrafts">,
  itemId: string,
  hint: TargetHint,
  plannedDrafts: string
): UsedTarget | null =>
  db.transaction(tx => {
    const item = tx
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.id, itemId))
      .get();
    if (!item) return null;
    const group = item.groupId ? snapshotGroupTx(tx, item.groupId) : undefined;
    tx.update(workoutExercisesTable)
      .set({ targetMin: hint.targetMin, targetMax: hint.targetMax, plannedDrafts })
      .where(eq(workoutExercisesTable.id, we.id))
      .run();
    // A group row's target is the group's, in every routine
    syncGroupsTx(tx, [
      updateRoutineRowTx(tx, itemId, { targetMin: hint.targetMin, targetMax: hint.targetMax }),
    ]);
    markDataChanged();
    return {
      ...(group ? { group } : {}),
      item,
      we: {
        id: we.id,
        targetMin: we.targetMin,
        targetMax: we.targetMax,
        plannedDrafts: we.plannedDrafts,
      },
    };
  });

/**
 * Undo for "Use 20": both rows as they were, the item's old change stamp included, and a group
 * row's group in every routine.
 */
export const undoUsedTarget = ({ item, we, group }: UsedTarget) => {
  db.transaction(tx => {
    if (group) restoreGroupSnapshotTx(tx, group);
    const { id, ...weRest } = we;
    tx.update(workoutExercisesTable).set(weRest).where(eq(workoutExercisesTable.id, id)).run();
    const { id: itemId, ...itemRest } = item;
    // Setting the old stamp in the same write keeps the trigger from stamping it anew
    tx.update(templateItemsTable).set(itemRest).where(eq(templateItemsTable.id, itemId)).run();
  });
  markDataChanged();
};
