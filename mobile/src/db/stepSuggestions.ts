import { and, asc, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { syncGroupsTx, updateRoutineRowTx } from "./exerciseGroups";
import { templateItemsTable, workoutExercisesTable } from "./schema";
import type { SelectTemplateItem } from "./types";
import { changeStepTx } from "./workoutSession";

/**
 * The routine row a progression suggestion is about: the first row of the routine with the same
 * exercise and section (the rule of workout/templateDiff). A routine with it twice uses the first.
 */
export type RoutineRow = { presetId: number; exerciseId: string; section: string };

type Reader = Pick<typeof db, "select">;

const rowFor = (tx: Reader, { presetId, exerciseId, section }: RoutineRow) =>
  tx
    .select()
    .from(templateItemsTable)
    .where(
      and(
        eq(templateItemsTable.presetId, presetId),
        eq(templateItemsTable.exerciseId, exerciseId),
        eq(templateItemsTable.section, section)
      )
    )
    .orderBy(asc(templateItemsTable.position))
    .limit(1)
    .all()[0];

/** The routine row, for its stepSeenAt (stepSuggestion's input) and its id. */
export const routineRowFor = (row: RoutineRow): SelectTemplateItem | undefined => rowFor(db, row);

/**
 * "Use" on a harder step: the routine row takes the step's exercise, keeping its sets, targets
 * and rest. With `workoutExerciseId` (the workout card), the card changes too, through Change
 * step (changeStepTx / splitForStep), not Swap, which would reset targets and rest. Returns the
 * routine row's id, or null when the routine has no such row (then only the card changes).
 */
export const applyHarderStep = (
  routine: RoutineRow,
  to: string,
  workoutExerciseId?: string
): string | null => {
  const id = db.transaction(tx => {
    const item = rowFor(tx, routine);
    // A group row's exercise is the group's (spec 20): every routine with the group moves up
    if (item) syncGroupsTx(tx, [updateRoutineRowTx(tx, item.id, { exerciseId: to })]);
    if (workoutExerciseId) changeStepTx(tx, workoutExerciseId, to);
    return item?.id ?? null;
  });
  markDataChanged();
  return id;
};

/**
 * "Use" on add weight: the routine row plans `kg` on every set, and with `workoutExerciseId` the
 * card's sets not logged yet do too. Returns the routine row's id, or null when there is none.
 */
export const applyAddedWeight = (
  routine: RoutineRow,
  kg: number,
  workoutExerciseId?: string
): string | null => {
  const id = db.transaction(tx => {
    const item = rowFor(tx, routine);
    // kg stays on this routine's row, a group row's too (spec 20)
    if (item) updateRoutineRowTx(tx, item.id, { loadKg: kg, setLoadsKg: null });
    if (workoutExerciseId)
      tx.update(workoutExercisesTable)
        .set({ targetLoadKg: kg, targetSetLoadsKg: null })
        .where(eq(workoutExercisesTable.id, workoutExerciseId))
        .run();
    return item?.id ?? null;
  });
  markDataChanged();
  return id;
};

/**
 * "Not yet": stamps the routine row with the newest qualifying workout's start (the suggestion's
 * seenAt), so it comes back only after 2 newer qualifying workouts.
 */
export const stepNotYet = (routine: RoutineRow, seenAt: string) => {
  const item = rowFor(db, routine);
  if (!item) return;
  db.update(templateItemsTable)
    .set({ stepSeenAt: seenAt })
    .where(eq(templateItemsTable.id, item.id))
    .run();
  markDataChanged();
};
