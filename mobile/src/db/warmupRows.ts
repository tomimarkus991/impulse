import { and, eq } from "drizzle-orm";
import type { db } from "../../app/_layout";
import { newId } from "./ids";
import { workoutExercisesTable } from "./schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Drills put first in a workout's Warm-up section, one timed set each with no rest; the section's
 * rows move down. `target` is seconds. Shared by addSessionWarmup, an ease back in's required
 * drills (guardrails.ts), which pass their guardrail JSON, and the re-warm after a long pause,
 * which marks its rows `rewarm`. A drill the workout has already, in any section, or twice in
 * `drills` is left out, except for the re-warm, which does its drills again on purpose. Returns
 * the new rows' ids.
 */
export const insertWarmupRowsTx = (
  tx: Tx,
  workoutId: string,
  drills: { exerciseId: string; target: number }[],
  guardrail: string | null = null,
  /** Added by the welcome-back sheet after a long pause (workout/rewarm) */
  rewarm = false
) => {
  const have = new Set(
    rewarm
      ? []
      : tx
          .select({ exerciseId: workoutExercisesTable.exerciseId })
          .from(workoutExercisesTable)
          .where(eq(workoutExercisesTable.workoutId, workoutId))
          .all()
          .map(r => r.exerciseId)
  );
  const fresh = drills.filter(d => {
    if (have.has(d.exerciseId)) return false;
    if (!rewarm) have.add(d.exerciseId);
    return true;
  });
  if (!fresh.length) return [];
  const rows = fresh.map((drill, i) => ({
    id: newId(),
    workoutId,
    exerciseId: drill.exerciseId,
    position: i,
    section: "warmup",
    supersetGroup: null,
    plannedSets: 1,
    targetMin: drill.target,
    targetMax: drill.target,
    restSec: null,
    status: "added",
    timed: true,
    guardrail,
    rewarm,
  }));
  const warmup = tx
    .select({ id: workoutExercisesTable.id, position: workoutExercisesTable.position })
    .from(workoutExercisesTable)
    .where(
      and(
        eq(workoutExercisesTable.workoutId, workoutId),
        eq(workoutExercisesTable.section, "warmup")
      )
    )
    .all();
  for (const we of warmup)
    tx.update(workoutExercisesTable)
      .set({ position: we.position + rows.length })
      .where(eq(workoutExercisesTable.id, we.id))
      .run();
  tx.insert(workoutExercisesTable).values(rows).run();
  return rows.map(r => r.id);
};
