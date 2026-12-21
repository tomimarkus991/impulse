import type { ExerciseKind, LoadStyle } from "../db/types";
import { startingLoad } from "./ghostValues";
import { DEFAULT_REST_SEC } from "./restInput";
import { startTarget } from "./startTarget";
import type { HistoryEntry } from "./types";

/** The planned part of a routine row: what a newly added exercise starts with. */
export type Setup = {
  sets: number;
  targetMin: number | null;
  targetMax: number | null;
  restSec: number | null;
  loadKg: number | null;
  setLoadsKg: string | null;
  bands: string | null;
};

/** The exercise's row in a routine, with when that routine was last trained (null: never). */
export type RoutineSetup = Setup & { presetId: number; section: string; trainedAt: string | null };

const range = (values: (number | null)[]) => {
  const xs = values.filter((v): v is number => v != null && v > 0);
  return xs.length ? { targetMin: Math.min(...xs), targetMax: Math.max(...xs) } : null;
};

/**
 * What an exercise added to a routine starts with, so nothing has to be typed twice:
 * 1. its setup in a routine: this one (a second copy) first, then the one trained most recently;
 * 2. else its last workout: that many work sets, their lowest to highest reps (or seconds) as the
 *    target, and the first work set's kg;
 * 3. else 3 sets of 8–12 with the usual rest.
 * A distance or duration exercise (a run, a sport in minutes) is one block: one set and no rest.
 * Into Warm-up, only a Warm-up row elsewhere counts, else one set without a target, and there's no rest.
 */
export const startSetup = ({
  kind,
  presetId,
  section,
  routines,
  last,
}: {
  kind: ExerciseKind;
  presetId: number;
  section: string;
  routines: RoutineSetup[];
  last: HistoryEntry | null;
}): Setup => {
  const warmup = section === "warmup";
  const block = kind === "distance" || kind === "duration";
  const rest = warmup || block ? null : DEFAULT_REST_SEC;
  const [from] = routines
    .filter(r => !warmup || r.section === "warmup")
    .sort(
      (a, b) =>
        Number(b.presetId === presetId) - Number(a.presetId === presetId) ||
        (b.trainedAt ?? "").localeCompare(a.trainedAt ?? "")
    );
  if (from) {
    const { sets, targetMin, targetMax, restSec, loadKg, setLoadsKg, bands } = from;
    return {
      sets,
      targetMin,
      targetMax,
      restSec: warmup ? null : restSec,
      loadKg,
      setLoadsKg,
      bands,
    };
  }
  const blank = { loadKg: null, setLoadsKg: null, bands: null };
  if (warmup) return { sets: 1, targetMin: null, targetMax: null, restSec: null, ...blank };
  const work = last?.sets.filter(s => !s.warmup) ?? [];
  if (work.length) {
    const firsts = work.map(s => s.segments[0]);
    const target =
      kind === "reps"
        ? range(firsts.map(s => s?.reps ?? null))
        : kind === "time"
          ? range(firsts.map(s => s?.seconds ?? null))
          : null;
    return {
      sets: Math.min(work.length, 10),
      ...(target ?? { targetMin: null, targetMax: null }),
      restSec: rest,
      ...blank,
      loadKg: startingLoad(work),
    };
  }
  return { sets: block ? 1 : 3, ...startTarget(kind), restSec: rest, ...blank };
};

/**
 * Whether a routine row plans kg: not for a distance, nor for a bodyweight duration such as a
 * sport in minutes, where "Added kg" means nothing. A weighted one (a sled push) keeps it.
 */
export const plansLoad = (kind: ExerciseKind, loadStyle: LoadStyle): boolean =>
  kind !== "distance" && !(kind === "duration" && loadStyle === "bodyweight");
