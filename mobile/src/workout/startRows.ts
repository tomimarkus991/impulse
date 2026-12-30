import type { ExerciseKind } from "../db/types";
import { libraryLoadStep } from "../db/seed/library";
import { loadStepFor, timeStepFor } from "./loadCard";
import { replaceLoad } from "./ghostValues";
import { bumpReason, bumpRows, capRows, heldBump, startingRows } from "./progression";
import type { BandInfo } from "./progress/types";
import { bandsFor } from "./setBands";
import { defaultDraft } from "./setBlocks";
import { loadsFor } from "./setLoads";
import { timedHistory, untimedHistory } from "./timedRows";
import type { HistoryEntry, SetDraft } from "./types";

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
 * an untimed reps row ignores the timer's seconds-only sets of the same exercise. Each row's reps
 * (seconds for a hold) stop at the goal's top (capRows); a timed row's seconds come from the timer.
 */
export const plannedStartRows = (
  item: StartItem,
  lastWork: SetDraft[],
  bandsById: Map<string, BandInfo>
) => {
  const blank = defaultDraft(item.kind, item.perSide, item.targetMin, item.targetMax, item.timed);
  const last = item.timed ? timedHistory(lastWork, blank) : untimedHistory(lastWork, item.kind);
  const n = Math.max(item.plannedSets, last.length);
  const started = startingRows(
    last,
    item.plannedSets,
    // The routine's kg for each row: one for all, or each set's own
    loadsFor(item.targetLoadKg, item.targetSetLoadsKg, n),
    blank,
    // The routine's bands for each row, like its kg
    bandsFor(item.targetBands, n),
    bandsById
  );
  const rows = item.timed ? started : capRows(started, item.kind, item.targetMin, item.targetMax);
  return { rows, last };
};

/** A workout_exercise with its exercise, as startRowsFor needs it */
export type StartExercise = Omit<StartItem, "kind" | "perSide"> & {
  exerciseId: string;
  exercise: {
    kind: string;
    perSide: boolean;
    loadStepKg: number | null;
    timeStepSec: number | null;
  };
};

/**
 * An exercise's starting rows and its bump, before any guardrail (spec 2.5): plannedStartRows,
 * then bumpRows against `lastEntry` (the entry `lastWork` came from) and the bump line, or the work
 * set whose 0 left held the bump back (`held`, roadmap 35). Shared by the workout screen, which
 * starts from it, and the finish page, which asks what the next workout would start with. `bands` are the user's bands that aren't archived. `planLoadKg` is the
 * exercise's tendon plan load: it replaces every row's kg, even a heavier last time, and the plan
 * paces the climb, so there is no bump.
 */
export const startRowsFor = (
  we: StartExercise,
  lastWork: SetDraft[],
  lastEntry: HistoryEntry | null,
  ctx: { bands: BandInfo[]; bandsById: Map<string, BandInfo>; planLoadKg?: number | null }
) => {
  const kind = we.exercise.kind as ExerciseKind;
  const { rows: planned, last } = plannedStartRows(
    { ...we, kind, perSide: we.exercise.perSide },
    lastWork,
    ctx.bandsById
  );
  const planLoadKg = ctx.planLoadKg ?? null;
  const rows =
    planLoadKg == null ? planned : planned.map(r => (r ? replaceLoad(r, planLoadKg) : r));
  const loadStepKg = loadStepFor(we.exercise.loadStepKg, libraryLoadStep(we.exerciseId));
  const timeStepSec = timeStepFor(
    we.exercise.timeStepSec,
    rows.find(r => r)?.segments[0]?.seconds ?? we.targetMin
  );
  const input = {
    last: lastEntry,
    rows,
    kind,
    targetMin: we.targetMin,
    loadStepKg,
    timeStepSec,
    bands: ctx.bands,
    timed: we.timed,
  };
  const bump = planLoadKg != null ? null : bumpRows(input);
  const reason = bump ? bumpReason(bump.kinds, last, kind, loadStepKg, timeStepSec) : null;
  // A set with nothing left last time held the bump back (roadmap 35): its number, for the line
  const held = planLoadKg != null || bump ? null : heldBump(input);
  return { rows, last, bump, reason, held, loadStepKg, timeStepSec };
};
