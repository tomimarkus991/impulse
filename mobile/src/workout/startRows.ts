import type { ExerciseKind } from "../db/types";
import { startingRows } from "./progression";
import type { BandInfo } from "./progress/types";
import { bandsFor } from "./setBands";
import { defaultDraft } from "./setBlocks";
import { loadsFor } from "./setLoads";
import { timedHistory, untimedHistory } from "./timedRows";
import type { SetDraft } from "./types";

/** A workout_exercise (or a routine item about to become one), as its starting rows need it */
export type StartItem = {
  kind: ExerciseKind;
  perSide: boolean;
  plannedSets: number;
  targetMin: number | null;
  targetMax: number | null;
  targetLoadKg: number | null;
  targetSetLoadsKg: string | null;
  targetBands: string | null;
  timed: boolean;
};

/**
 * The rows an exercise starts from before any bump or guardrail (spec 2.5): last time's work sets
 * (`lastWork`, see lastWorkSets) with the routine's kg and bands. `last` is the history they were
 * read from: a timed row ignores last time's reps-only sets, so its rows start from its seconds;
 * an untimed reps row ignores the timer's seconds-only sets of the same exercise.
 */
export const plannedStartRows = (
  item: StartItem,
  lastWork: SetDraft[],
  bandsById: Map<string, BandInfo>
) => {
  const blank = defaultDraft(item.kind, item.perSide, item.targetMin, item.targetMax);
  const last = item.timed ? timedHistory(lastWork, blank) : untimedHistory(lastWork, item.kind);
  const n = Math.max(item.plannedSets, last.length);
  const rows = startingRows(
    last,
    item.plannedSets,
    // The routine's kg for each row: one for all, or each set's own
    loadsFor(item.targetLoadKg, item.targetSetLoadsKg, n),
    blank,
    // The routine's bands for each row, like its kg
    bandsFor(item.targetBands, n),
    bandsById
  );
  return { rows, last };
};
