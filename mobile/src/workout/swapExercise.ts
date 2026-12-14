import type { ExerciseKind, SelectWorkoutExercise } from "../db/types";
import { keptDrafts, type Placed, rowsFrom, shiftsAfter } from "./changeStep";
import { DEFAULT_REST_SEC } from "./restInput";
import { startTarget } from "./startTarget";

type Card = Omit<SelectWorkoutExercise, "id">;

/** "Swap exercise": `sets` of the `left` sets still to do go to another exercise. */
export type Swap = { exerciseId: string; kind: ExerciseKind; sets: number; left: number };

export type SwapPlan = {
  /** The card itself: it keeps just its done sets, or, with none done, becomes the swapped-in exercise */
  update: Partial<Card>;
  /** New cards right after it, in order: the swapped-in exercise (unless the card became it), then the original's last sets */
  added: Card[];
  /** Later exercises of the same section, moved down to make room */
  shifts: { id: string; position: number }[];
};

/**
 * Swaps some of a card's sets for another exercise, the way "Change step" does: done work sets
 * (confirmed or skipped) stay on the card, the swapped-in exercise follows with `sets` sets, and
 * the original's `left - sets` remaining sets come after it, with its targets. The swapped-in
 * exercise starts like one added to a routine: 8–12 reps for a rep exercise, three minutes' rest,
 * no kg or bands.
 */
export const planSwap = (
  we: SelectWorkoutExercise & { sets: { warmup: boolean }[] },
  all: Placed[],
  swap: Swap
): SwapPlan => {
  const done = we.sets.filter(s => !s.warmup).length;
  const later = Math.max(0, swap.left - swap.sets);
  const swapped = {
    exerciseId: swap.exerciseId,
    plannedSets: swap.sets,
    // A timed Warm-up row stays timed with its seconds (warm-up timer spec 2.2a)
    ...(we.timed ? { targetMin: we.targetMin, targetMax: we.targetMax } : startTarget(swap.kind)),
    timed: we.timed,
    rewarm: we.rewarm,
    restSec: DEFAULT_REST_SEC,
    targetLoadKg: null,
    targetSetLoadsKg: null,
    targetBands: null,
    plannedDrafts: null,
    status: "added",
    note: null,
    bumpUndone: false,
    warmupPlan: null,
    guardrail: null,
  };
  const place = (offset: number) => ({
    workoutId: we.workoutId,
    position: we.position + offset,
    section: we.section,
    supersetGroup: we.supersetGroup,
  });
  // The original's last sets, with the targets of the rows they take over
  const rest = (offset: number, status: string): Card => ({
    ...place(offset),
    exerciseId: we.exerciseId,
    plannedSets: later,
    targetMin: we.targetMin,
    targetMax: we.targetMax,
    restSec: we.restSec,
    timed: we.timed,
    rewarm: we.rewarm,
    ...rowsFrom(we, done + swap.sets, later),
    status,
    note: null,
    bumpUndone: false,
    warmupPlan: null,
    guardrail: null,
  });

  if (!done) {
    // Nothing done: the card itself becomes the swapped-in exercise, warm-ups and all
    const added = later ? [rest(1, we.status)] : [];
    return { update: swapped, added, shifts: shiftsAfter(we, all, added.length) };
  }
  const added = [{ ...place(1), ...swapped }, ...(later ? [rest(2, "added")] : [])];
  return {
    update: { plannedSets: done, plannedDrafts: keptDrafts(we, done) },
    added,
    shifts: shiftsAfter(we, all, added.length),
  };
};

const setsText = (n: number) => `${n} ${n === 1 ? "set" : "sets"}`;

/** The swap sheet's lines: what stays done, what follows the swapped-in sets, and the button. */
export const swapCopy = ({
  done,
  left,
  sets,
  original,
}: {
  done: number;
  left: number;
  sets: number;
  picked: string;
  original: string;
}) => {
  const total = done + left;
  const kept =
    done === 0
      ? ""
      : done === 1
        ? `Set 1 of ${total} stays done. `
        : `Sets 1–${done} of ${total} stay done. `;
  const later = left - sets;
  return {
    status: `${kept}${setsText(left)} left.`,
    then: later > 0 ? `Then ${later} more ${later === 1 ? "set" : "sets"} of ${original}.` : null,
    button: `Swap ${setsText(sets)}`,
  };
};
