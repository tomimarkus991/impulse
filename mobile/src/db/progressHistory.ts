import { and, asc, eq, inArray, min, ne, notInArray, sql } from "drizzle-orm";
import { db } from "../../app/_layout";
import type { BandUse, Section } from "./types";
import {
  eventsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";
import type { ProgressSet } from "../workout/progress/types";
import { TIMER_CREDITS, type TimerCredit } from "../workout/progress/timerCredits";
import type { Outcome } from "../workout/progress/chart";
import type { WorkoutSource } from "../workout/source";
import { parseSetSettings } from "../workout/settings";

/**
 * Every working set (not a warm-up set, not in a routine's Warm-up section, not skipped) of every
 * finished workout, oldest first, one join so there is no parameter limit. Log results included; callers drop them where they don't count.
 */
export const loadProgressSets = async (): Promise<ProgressSet[]> => {
  const rows = await db
    .select({
      setId: workoutSetsTable.id,
      workoutId: workoutsTable.id,
      exerciseId: workoutExercisesTable.exerciseId,
      startedAt: workoutsTable.startedAt,
      completedAt: workoutSetsTable.completedAt,
      finishedAt: workoutsTable.finishedAt,
      section: workoutExercisesTable.section,
      source: workoutsTable.source,
      bodyweightKg: workoutsTable.bodyweightKg,
      // The lower of the start and the welcome-back answers: running on empty reads the worse one
      readiness: sql<
        number | null
      >`min(coalesce(${workoutsTable.readiness}, ${workoutsTable.resumeReadiness}), coalesce(${workoutsTable.resumeReadiness}, ${workoutsTable.readiness}))`,
      rpe: workoutsTable.rpe,
      tags: workoutSetsTable.tags,
      restSec: workoutSetsTable.restSec,
      reserve: workoutSetsTable.reserve,
      settings: workoutSetsTable.settings,
      kind: workoutSetSegmentsTable.kind,
      side: workoutSetSegmentsTable.side,
      reps: workoutSetSegmentsTable.reps,
      seconds: workoutSetSegmentsTable.seconds,
      loadKg: workoutSetSegmentsTable.loadKg,
      bands: workoutSetSegmentsTable.bands,
    })
    .from(workoutSetSegmentsTable)
    .innerJoin(workoutSetsTable, eq(workoutSetsTable.id, workoutSetSegmentsTable.workoutSetId))
    .innerJoin(
      workoutExercisesTable,
      eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
    )
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(
      and(
        eq(workoutsTable.status, "finished"),
        eq(workoutSetsTable.warmup, false),
        // Easy warm-up versions (low parallette pike push-ups) would drag the exercise's numbers down
        ne(workoutExercisesTable.section, "warmup"),
        eq(workoutSetsTable.skipped, false)
      )
    )
    .orderBy(
      asc(workoutsTable.startedAt),
      asc(workoutExercisesTable.position),
      asc(workoutSetsTable.position),
      asc(workoutSetSegmentsTable.position)
    );

  const sets = new Map<string, ProgressSet>();
  for (const r of rows) {
    const set = sets.get(r.setId) ?? {
      setId: r.setId,
      workoutId: r.workoutId,
      exerciseId: r.exerciseId,
      startedAt: r.startedAt,
      completedAt: r.completedAt,
      finishedAt: r.finishedAt,
      section: r.section as Section,
      source: r.source as WorkoutSource,
      bodyweightKg: r.bodyweightKg,
      tags: r.tags,
      restSec: r.restSec,
      reserve: r.reserve,
      readiness: r.readiness,
      rpe: r.rpe,
      settings: parseSetSettings(r.settings),
      segments: [],
    };
    set.segments.push({
      kind: r.kind as ProgressSet["segments"][number]["kind"],
      side: r.side as ProgressSet["segments"][number]["side"],
      reps: r.reps,
      seconds: r.seconds,
      loadKg: r.loadKg,
      bands: JSON.parse(r.bands) as BandUse[],
    });
    sets.set(r.setId, set);
  }
  return [...sets.values()];
};

/** Sick and injured days with their notes (which injury), for the chart's red lines. */
export const loadIllness = async (): Promise<Outcome[]> =>
  (await db
    .select({
      startedAt: workoutsTable.startedAt,
      status: workoutsTable.status,
      note: workoutsTable.note,
      finishedAt: workoutsTable.finishedAt,
    })
    .from(workoutsTable)
    .where(inArray(workoutsTable.status, ["sick", "injured"]))) as Outcome[];

/**
 * The oldest finished strength workout (not a log result, timer session or calendar day): firsts
 * near it are hidden.
 */
export const loadFirstWorkoutAt = async (): Promise<string | null> => {
  const [r] = await db
    .select({ at: min(workoutsTable.startedAt) })
    .from(workoutsTable)
    .where(
      and(
        eq(workoutsTable.status, "finished"),
        notInArray(workoutsTable.source, ["log", "timer", "calendar"])
      )
    );
  return r?.at ?? null;
};

/**
 * Finished timer runs of the routines in TIMER_CREDITS: they have no sets, so they count toward
 * the weekly volume by their routine's credit instead.
 */
export const loadTimerCredits = async (): Promise<TimerCredit[]> => {
  const rows = await db
    .select({ title: eventsTable.title, at: workoutsTable.startedAt })
    .from(workoutsTable)
    .innerJoin(eventsTable, eq(eventsTable.id, workoutsTable.eventId))
    .where(
      and(
        eq(workoutsTable.status, "finished"),
        eq(workoutsTable.source, "timer"),
        inArray(eventsTable.title, Object.keys(TIMER_CREDITS))
      )
    );
  return rows.map(r => ({ startedAt: r.at, ...TIMER_CREDITS[r.title] }));
};

/**
 * When every finished workout started, any source but log results: strength workouts, Notion,
 * timer sessions and calendar days. For the overview's heatmap and weekly streak.
 */
export const loadWorkoutDays = async (): Promise<string[]> =>
  (
    await db
      .select({ at: workoutsTable.startedAt })
      .from(workoutsTable)
      .where(and(eq(workoutsTable.status, "finished"), ne(workoutsTable.source, "log")))
      .orderBy(asc(workoutsTable.startedAt))
  ).map(r => r.at);
