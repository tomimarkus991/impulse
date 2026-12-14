import { desc, eq, inArray } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { parseWeGuardrail } from "../workout/guardrails/actionJson";
import { warmupSkipPlan } from "../workout/guardrails/spotLock";
import { newId } from "./ids";
import { workoutExercisesTable, workoutSetsTable } from "./schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** A workout's rows as the spot lock reads them: each with its sets and parsed guardrail */
export const lockRowsTx = (tx: Tx, workoutId: string) => {
  const wes = tx
    .select({
      id: workoutExercisesTable.id,
      status: workoutExercisesTable.status,
      section: workoutExercisesTable.section,
      plannedSets: workoutExercisesTable.plannedSets,
      guardrail: workoutExercisesTable.guardrail,
    })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, workoutId))
    .all();
  const sets = wes.length
    ? tx
        .select({
          workoutExerciseId: workoutSetsTable.workoutExerciseId,
          skipped: workoutSetsTable.skipped,
          warmup: workoutSetsTable.warmup,
        })
        .from(workoutSetsTable)
        .where(
          inArray(
            workoutSetsTable.workoutExerciseId,
            wes.map(w => w.id)
          )
        )
        .all()
    : [];
  return wes.map(w => ({
    ...w,
    guardrail: parseWeGuardrail(w.guardrail),
    sets: sets.filter(s => s.workoutExerciseId === w.id),
  }));
};

/**
 * "Skip warm-up" on an exercise an ease back in locked (spec 2.5): the drills not done go in as
 * skipped by the guardrail (a started one keeps its sets and skips the rest, as Skip set does),
 * and the action's eased exercises open for this workout.
 */
export const skipSpotWarmup = (workoutId: string, actionId: string) => {
  db.transaction(tx => {
    const rows = lockRowsTx(tx, workoutId);
    const { skipExercises, skipSets, open } = warmupSkipPlan(rows, actionId);
    for (const s of skipExercises)
      tx.update(workoutExercisesTable)
        .set({ status: "skipped", guardrail: JSON.stringify(s.guardrail) })
        .where(eq(workoutExercisesTable.id, s.weId))
        .run();
    for (const s of skipSets) {
      const [last] = tx
        .select({ position: workoutSetsTable.position })
        .from(workoutSetsTable)
        .where(eq(workoutSetsTable.workoutExerciseId, s.weId))
        .orderBy(desc(workoutSetsTable.position))
        .limit(1)
        .all();
      // A skipped set with no segments holds its row, as skipSet writes it
      tx.insert(workoutSetsTable)
        .values(
          Array.from({ length: s.count }, (_, i) => ({
            id: newId(),
            workoutExerciseId: s.weId,
            position: (last?.position ?? -1) + 1 + i,
            skipped: true,
            completedAt: new Date().toISOString(),
          }))
        )
        .run();
    }
    for (const o of open)
      tx.update(workoutExercisesTable)
        .set({ guardrail: JSON.stringify(o.guardrail) })
        .where(eq(workoutExercisesTable.id, o.weId))
        .run();
  });
  markDataChanged();
};
