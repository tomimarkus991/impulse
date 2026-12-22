import type { SelectWorkoutExercise } from "../db/types";
import { plannedEntries } from "./plannedDrafts";
import { bandsFor, setBandsText } from "./setBands";
import { loadsFor, setLoadsChanges } from "./setLoads";

export type Placed = Pick<SelectWorkoutExercise, "id" | "position" | "section">;

/** What "Change step" does to a card that already has done sets. */
export type StepSplit = {
  /** The card keeps its done sets and plans just those */
  keep: Pick<SelectWorkoutExercise, "plannedSets" | "plannedDrafts">;
  /** The new step's card, right after it: the rows not done yet, with their targets */
  added: Omit<SelectWorkoutExercise, "id">;
  /** Later exercises of the same section, one place down to make room */
  shifts: { id: string; position: number }[];
};

/** The stored draft list, or null when no row in it has a draft. */
export const draftsText = (list: unknown[]) => (list.some(Boolean) ? JSON.stringify(list) : null);

/**
 * The targets of the card's planned rows from `from` on (`rows` of them), for a card that takes
 * them over: their drafts (styles and settings too), kg and bands. Past the plan, the last row's
 * kg, bands, style and settings carry on.
 */
export const rowsFrom = (we: SelectWorkoutExercise, from: number, rows: number) => {
  const at = Math.min(from, Math.max(0, we.plannedSets - 1));
  const count = Math.max(1, rows);
  const loads = setLoadsChanges(
    loadsFor(we.targetLoadKg, we.targetSetLoadsKg, at + count).slice(at)
  );
  const bands = bandsFor(we.targetBands, at + count)?.slice(at);
  return {
    targetLoadKg: loads.loadKg,
    targetSetLoadsKg: loads.setLoadsKg,
    targetBands: bands ? setBandsText(bands) : null,
    plannedDrafts: draftsText(plannedEntries(we.plannedDrafts, from)),
  };
};

/** The card keeps its first `done` rows' drafts, styles and settings. */
export const keptDrafts = (we: SelectWorkoutExercise, done: number) =>
  draftsText(plannedEntries(we.plannedDrafts, 0, done));

/** Later exercises of the card's section, `by` places down to make room after it. */
export const shiftsAfter = (we: Placed, all: Placed[], by: number) =>
  all
    .filter(e => e.id !== we.id && e.section === we.section && e.position > we.position)
    .map(e => ({ id: e.id, position: e.position + by }));

/**
 * "Change step" on a card with done work sets (confirmed or skipped): they stay with the exercise
 * they were done on, and the sets still planned continue on `exerciseId` in a new card right
 * after it, in the same section and superset. Null when no work set is done yet: then the whole
 * card switches, warm-ups included.
 */
export const splitForStep = (
  we: SelectWorkoutExercise & { sets: { warmup: boolean }[] },
  all: Placed[],
  exerciseId: string
): StepSplit | null => {
  const done = we.sets.filter(s => !s.warmup).length;
  if (!done) return null;
  const remaining = Math.max(0, we.plannedSets - done);
  // Planned rows are numbered by work set, so the new card's row 0 is the old card's row `done`
  const rows = rowsFrom(we, done, remaining);

  return {
    keep: { plannedSets: done, plannedDrafts: keptDrafts(we, done) },
    added: {
      workoutId: we.workoutId,
      exerciseId,
      position: we.position + 1,
      section: we.section,
      supersetGroup: we.supersetGroup,
      plannedSets: remaining,
      targetMin: we.targetMin,
      targetMax: we.targetMax,
      restSec: we.restSec,
      timed: we.timed,
      rewarm: we.rewarm,
      ...rows,
      status: "added",
      note: null,
      bumpUndone: false,
      warmupPlan: null,
      guardrail: null,
    },
    shifts: shiftsAfter(we, all, 1),
  };
};
