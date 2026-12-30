import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../app/_layout";
import { SEED_ORDER } from "../workout/exerciseSuggestions";
import {
  isEmptyWeek,
  isFreeDay,
  nextWorkout,
  type NextExercise,
  type NextWorkout,
} from "../workout/progress/nextWorkout";
import type { Level } from "../workout/levelRank";
import { missedFamilies } from "../workout/progress/missedFamilies";
import type { PatternModes } from "../workout/progress/weeklyGuide";
import type { ProgressExercise } from "../workout/progress/types";
import {
  cachedEventDays,
  cachedExercises,
  cachedPausedDays,
  cachedPlannedSessions,
  cachedProgressSets,
  cachedSuggestionRoutines,
  cachedTimerCredits,
} from "./historyCache";
import { exercisesTable, presetsTable, workoutExercisesTable } from "./schema";
import type { ExerciseKind, LoadStyle, SelectExercise } from "./types";
import { addSessionExercise, startWorkoutNow } from "./workoutSession";

/**
 * "Start" on the next-workout card: starts the routine now and adds the suggested exercises to the
 * end of this workout's Main. The routine stays as it is. An exercise the routine already has as a
 * Main row keeps the routine's sets. Returns the workout id, or null if the routine is gone.
 */
export const startNextWorkout = async (presetId: number, picks: NextExercise[]) => {
  const presets = db.select().from(presetsTable).all();
  const preset = presets.find(p => p.id === presetId && !p.archived);
  if (!preset) return null;
  const { workoutId } = await startWorkoutNow(preset, presets);
  const rows = db
    .select({
      exerciseId: workoutExercisesTable.exerciseId,
      position: workoutExercisesTable.position,
    })
    .from(workoutExercisesTable)
    .where(
      and(eq(workoutExercisesTable.workoutId, workoutId), eq(workoutExercisesTable.section, "main"))
    )
    .all();
  const have = new Set(rows.map(r => r.exerciseId));
  const add = picks.filter(p => !have.has(p.id));
  if (!add.length) return workoutId;
  const kinds = new Map(
    db
      .select({ id: exercisesTable.id, kind: exercisesTable.kind })
      .from(exercisesTable)
      .where(
        inArray(
          exercisesTable.id,
          add.map(p => p.id)
        )
      )
      .all()
      .map(e => [e.id, e.kind as ExerciseKind])
  );
  let position = Math.max(-1, ...rows.map(r => r.position)) + 1;
  for (const p of add) {
    const kind = kinds.get(p.id);
    if (!kind) continue;
    await addSessionExercise(workoutId, { id: p.id, kind }, position++, p.sets);
  }
  return workoutId;
};

const toExercises = (rows: SelectExercise[]) =>
  new Map<string, ProgressExercise>(
    rows.map(e => [
      e.id,
      {
        id: e.id,
        name: e.name,
        pattern: e.pattern,
        kind: e.kind as ExerciseKind,
        perSide: e.perSide,
        loadStyle: e.loadStyle as LoadStyle,
        image: e.image,
        archived: e.archived,
      },
    ])
  );

/**
 * The nudge for the calendar banner, the Progress tab dot and the notification: the next workout
 * on a free day at `now`, else null. Null too before the first finished workout: nothing can be
 * behind yet, and the calendar's empty week card speaks instead. A family missed this week isn't
 * asked for (missedFamilies). Reads the Progress tab's cached history.
 */
export const loadNextNudge = async (
  now: Date,
  modes: PatternModes,
  level: Level | null
): Promise<NextWorkout | null> => {
  const [sets, rows, credits, away, routines, planned, events] = await Promise.all([
    cachedProgressSets(),
    cachedExercises(),
    cachedTimerCredits(),
    cachedPausedDays(),
    cachedSuggestionRoutines(),
    cachedPlannedSessions(),
    cachedEventDays(),
  ]);
  if (!sets.length) return null;
  if (!isFreeDay({ planned, sets, away, events, now })) return null;
  const exercises = toExercises(rows);
  return nextWorkout({
    sets,
    exercises,
    routines,
    seedOrder: SEED_ORDER,
    now,
    modes,
    credits,
    planned,
    leaveOut: missedFamilies(planned, exercises, now),
    level,
  });
};

/**
 * The empty week card's ready workout: the next workout on any day, while nothing is finished yet.
 * Null once something is. On a fresh install it is the goal's focus group (Legs for Glutes), else Pull.
 */
export const loadFirstWorkout = async (
  now: Date,
  modes: PatternModes,
  level: Level | null
): Promise<NextWorkout | null> => {
  const [sets, rows, credits, routines, planned] = await Promise.all([
    cachedProgressSets(),
    cachedExercises(),
    cachedTimerCredits(),
    cachedSuggestionRoutines(),
    cachedPlannedSessions(),
  ]);
  if (sets.length) return null;
  return nextWorkout({
    sets,
    exercises: toExercises(rows),
    routines,
    seedOrder: SEED_ORDER,
    now,
    modes,
    credits,
    planned,
    level,
  });
};

/** Whether the calendar shows the empty week card (isEmptyWeek). */
export const loadWeekEmpty = async (now: Date) => {
  const [sets, planned] = await Promise.all([cachedProgressSets(), cachedPlannedSessions()]);
  return isEmptyWeek({ sets, planned, now });
};
