import type { ExerciseKind } from "../../db/types";
import { exerciseRows } from "../sessionFlow";
import { confirmDraft } from "../setBlocks";
import type { SetDraft } from "../types";
import { sessionPoints, type Metric } from "./chart";
import type { BandInfo, ProgressExercise, ProgressSet } from "./types";

/**
 * One exercise's sets in the workout on screen, for the progress sheet and page: the work sets
 * logged so far, and each open row as its ✓ would save it.
 */
export type TodaySets = {
  workoutId: string;
  /** The workout's start, ISO */
  startedAt: string;
  bodyweightKg: number | null;
  logged: SetDraft[];
  open: SetDraft[];
};

type RowsExercise = {
  status: string;
  timed: boolean;
  targetMin: number | null;
  targetMax: number | null;
  exercise: { kind: string; perSide: boolean };
  sets: { warmup: boolean; skipped?: boolean }[];
};

/**
 * The open rows of an exercise card, each as its ✓ would save it (SetRow's ✓): the row's planned
 * draft, a row past the planned ones repeating the last, or the default without any. None for a
 * skipped exercise, nor for a run, whose ✓ opens the editor instead.
 */
export const openDrafts = (we: RowsExercise, ghosts: (SetDraft | null)[]): SetDraft[] => {
  const kind = we.exercise.kind as ExerciseKind;
  if (we.status === "skipped" || kind === "distance") return [];
  return exerciseRows(we.sets, ghosts.length)
    .filter(r => !r.confirmed && r.ghostIndex != null)
    .map(r =>
      confirmDraft(
        ghosts[r.ghostIndex!] ?? ghosts.at(-1) ?? null,
        kind,
        we.exercise.perSide,
        we.targetMin,
        we.targetMax,
        we.timed
      )
    )
    .filter(d => !d.warmup);
};

/** Drafts as the progress history's sets, in today's workout */
export const asProgress = (t: TodaySets, exerciseId: string, drafts: SetDraft[]): ProgressSet[] =>
  drafts.map((d, i) => ({
    setId: `today-${i}`,
    workoutId: t.workoutId,
    exerciseId,
    startedAt: t.startedAt,
    source: "app",
    segments: d.segments,
    bodyweightKg: t.bodyweightKg,
    settings: d.settings ?? null,
  }));

/**
 * One session's value for a metric, as the sheet and the chart count it: Volume counts the sets,
 * Total reps adds them up, every other metric takes the best set. Null when no set has one.
 */
export const sessionValue = (
  sets: ProgressSet[],
  metric: Metric,
  exercise: Pick<ProgressExercise, "loadStyle" | "settings">,
  bands: Map<string, BandInfo>
): number | null => {
  if (!sets.length) return null;
  if (metric === "volume") return sets.length;
  const points = sessionPoints(
    sets,
    metric,
    bands,
    new Set(),
    new Set(),
    exercise.loadStyle,
    exercise.settings ?? []
  );
  return points[0]?.value ?? null;
};

/**
 * Today's value for a metric: `done` from the logged sets only, `estimate` with the open rows
 * added as their ✓ would save them. Both null with nothing to count.
 */
export const todayValues = (
  t: TodaySets,
  exerciseId: string,
  metric: Metric,
  exercise: Pick<ProgressExercise, "loadStyle" | "settings">,
  bands: Map<string, BandInfo>
) => ({
  done: sessionValue(asProgress(t, exerciseId, t.logged), metric, exercise, bands),
  estimate: sessionValue(
    asProgress(t, exerciseId, [...t.logged, ...t.open]),
    metric,
    exercise,
    bands
  ),
});

/**
 * The workout on screen's sets per exercise, published while it runs so the full progress page
 * (a route of its own) can show today's estimate. Empty once the workout ends or closes.
 */
let published = new Map<string, TodaySets>();
export const publishToday = (byExercise: Map<string, TodaySets> | null) => {
  published = byExercise ?? new Map();
};
export const publishedToday = (exerciseId: string): TodaySets | null =>
  published.get(exerciseId) ?? null;
