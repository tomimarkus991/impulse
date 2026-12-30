import { eq, max } from "drizzle-orm";
import { db } from "../../app/_layout";
import { startSetup } from "../workout/addSetup";
import type { PastedRow } from "../workout/pasteWorkout";
import { exercisesTable, templateItemsTable } from "./schema";
import { insertTemplateItems, loadRoutineSetups, type TemplateItemInput } from "./templates";
import type { ExerciseKind } from "./types";
import { lastEntry } from "./workoutSession";

export type PastedPick = Pick<PastedRow, "sets" | "unit" | "min" | "max"> & { exerciseId: string };

/**
 * The pasted amount, when it fits the exercise: reps for a reps exercise, seconds for a timed
 * one. Anything else keeps what a picker add would start with.
 */
const pastedTarget = (kind: ExerciseKind, p: PastedPick) =>
  p.min != null &&
  ((kind === "reps" && p.unit === "reps") || (kind === "time" && p.unit === "seconds"))
    ? { targetMin: p.min, targetMax: p.max ?? p.min }
    : null;

/**
 * Adds the picked exercises to the end of the routine's Main, in order. Each row starts as one
 * added from the picker does, with the pasted sets and amount in place of its own where given.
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
      ...(p.sets ? { sets: Math.min(p.sets, 10) } : {}),
      ...pastedTarget(kind, p),
    });
  }
  return insertTemplateItems(rows).length;
};
