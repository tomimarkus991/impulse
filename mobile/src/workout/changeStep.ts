import type { SelectWorkoutExercise } from "../db/types";
import { parsePlannedDrafts } from "./plannedDrafts";
import { bandsFor, setBandsText } from "./setBands";
import { loadsFor, setLoadsChanges } from "./setLoads";

type Placed = Pick<SelectWorkoutExercise, "id" | "position" | "section">;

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
const draftsText = (list: unknown[]) => (list.some(Boolean) ? JSON.stringify(list) : null);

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
  const drafts = parsePlannedDrafts(we.plannedDrafts);
  // The kg and bands of the rows taken over; with none left, the last row's
  const from = Math.min(done, Math.max(0, we.plannedSets - 1));
  const rows = Math.max(1, remaining);
  const loads = setLoadsChanges(
    loadsFor(we.targetLoadKg, we.targetSetLoadsKg, from + rows).slice(from)
  );
  const bands = bandsFor(we.targetBands, from + rows)?.slice(from);

  return {
    keep: { plannedSets: done, plannedDrafts: draftsText(drafts.slice(0, done)) },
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
      targetLoadKg: loads.loadKg,
      targetSetLoadsKg: loads.setLoadsKg,
      targetBands: bands ? setBandsText(bands) : null,
      plannedDrafts: draftsText(drafts.slice(done)),
      status: "added",
      note: null,
    },
    shifts: all
      .filter(e => e.id !== we.id && e.section === we.section && e.position > we.position)
      .map(e => ({ id: e.id, position: e.position + 1 })),
  };
};
