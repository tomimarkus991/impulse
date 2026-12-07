import { and, desc, eq, inArray, lt } from "drizzle-orm";
import {
  sectionTimes,
  SectionTimes,
  TimedSet,
  usualTimes,
  UsualTimes,
} from "../workout/sectionTimes";
import { db } from "../../app/_layout";
import { workoutExercisesTable, workoutSetsTable, workoutsTable } from "./schema";

/**
 * Section times of the preset's last `n` finished workouts made in the app, newest first: those
 * started before `before` when given (a reopened workout compares with the ones before it), and
 * none without a logged set. Imported, log, timer and calendar
 * workouts have no real set times, so they never count.
 */
export const loadPastSectionTimes = async (
  presetId: number,
  before: string | null = null,
  n = 5
): Promise<SectionTimes[]> => {
  const workouts = await db
    .select()
    .from(workoutsTable)
    .where(
      and(
        eq(workoutsTable.presetId, presetId),
        eq(workoutsTable.status, "finished"),
        eq(workoutsTable.source, "app"),
        before ? lt(workoutsTable.startedAt, before) : undefined
      )
    )
    .orderBy(desc(workoutsTable.startedAt))
    // A few extra in case some have no logged sets
    .limit(n * 2);
  if (!workouts.length) return [];

  const rows = await db
    .select({
      workoutId: workoutExercisesTable.workoutId,
      section: workoutExercisesTable.section,
      completedAt: workoutSetsTable.completedAt,
      skipped: workoutSetsTable.skipped,
    })
    .from(workoutSetsTable)
    .innerJoin(
      workoutExercisesTable,
      eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
    )
    .where(
      inArray(
        workoutExercisesTable.workoutId,
        workouts.map(w => w.id)
      )
    );
  const sets = new Map<string, TimedSet[]>();
  for (const r of rows) sets.set(r.workoutId, [...(sets.get(r.workoutId) ?? []), r]);

  return workouts
    .flatMap(w => {
      const t = sectionTimes(w, sets.get(w.id) ?? []);
      return t ? [t] : [];
    })
    .slice(0, n);
};

/** The preset's usual time per section and in all, from its last five workouts (before `before`). */
export const loadUsualTimes = async (
  presetId: number,
  before: string | null = null
): Promise<UsualTimes> => usualTimes(await loadPastSectionTimes(presetId, before));
