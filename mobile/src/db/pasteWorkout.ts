import { eq, max } from "drizzle-orm";
import { db } from "../../app/_layout";
import { startSetup } from "../workout/addSetup";
import type { RowPlan } from "../workout/pasteWorkout";
import { exercisesTable, templateItemsTable } from "./schema";
import { insertTemplateItems, loadRoutineSetups, type TemplateItemInput } from "./templates";
import type { ExerciseKind } from "./types";
import { lastEntry } from "./workoutSession";

/** A row to add, as the review screen planned and showed it (workout/pasteWorkout planRow) */
export type PastedPick = Pick<RowPlan, "sets" | "targetMin" | "targetMax" | "restSec"> & {
  exerciseId: string;
};

/**
 * Adds the picked exercises to the end of the routine's Main, in order, with the sets, target
 * and rest the review screen showed. Kg and bands start as a picker add would.
 * Returns how many rows were added.
 */
export const addPastedWorkout = async (presetId: number, picks: PastedPick[]) => {
  const top = db
    .select({ at: max(templateItemsTable.position) })
    .from(templateItemsTable)
    .where(eq(templateItemsTable.presetId, presetId))
    .get();
  let position = top?.at == null ? 0 : top.at + 1;

  const rows: TemplateItemInput[] = [];
  for (const p of picks) {
    const exercise = db
      .select({ id: exercisesTable.id, kind: exercisesTable.kind })
      .from(exercisesTable)
      .where(eq(exercisesTable.id, p.exerciseId))
      .get();
    if (!exercise) continue;
    const kind = exercise.kind as ExerciseKind;
    const setup = startSetup({
      kind,
      presetId,
      section: "main",
      routines: loadRoutineSetups(exercise.id),
      last: await lastEntry(exercise.id, presetId),
    });
    rows.push({
      presetId,
      exerciseId: exercise.id,
      section: "main",
      position: position++,
      supersetGroup: null,
      note: null,
      timed: false,
      ...setup,
      sets: p.sets,
      targetMin: p.targetMin,
      targetMax: p.targetMax,
      restSec: p.restSec,
    });
  }
  return insertTemplateItems(rows).length;
};
