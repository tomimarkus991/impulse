import { libraryProgressions, type ProgressionLink } from "../db/seed/library";
import type { SelectExercise } from "../db/types";

type Linked = Pick<SelectExercise, "id" | "archived" | "progressions">;

/** The harder exercises this one is a step toward: its own list, else the library's. */
export const progressionsOf = (exercise: Linked): ProgressionLink[] => {
  if (exercise.progressions == null) return libraryProgressions(exercise.id);
  try {
    return JSON.parse(exercise.progressions) as ProgressionLink[];
  } catch {
    return [];
  }
};

/** The step this exercise is toward `goalId`, or null when it isn't on that ladder. */
const stepToward = (exercise: Linked, goalId: string) =>
  progressionsOf(exercise).find(p => p.of === goalId)?.step ?? null;

export type Ladder<T> = {
  /** Easiest first; the goal is the last step */
  steps: T[];
  goal: T;
  /** Where the exercise asked about stands */
  index: number;
};

/** The steps up to `goal`, easiest first; archived ones only when they are `exercise`. */
const ladderTo = <T extends Linked>(goal: T, exercise: T, all: T[]): Ladder<T> | null => {
  const steps = all
    .filter(e => e.id !== goal.id && stepToward(e, goal.id) != null)
    .filter(e => !e.archived || e.id === exercise.id)
    .sort((a, b) => stepToward(a, goal.id)! - stepToward(b, goal.id)!);
  if (!steps.length) return null;
  const list = [...steps, goal];
  return { steps: list, goal, index: list.findIndex(e => e.id === exercise.id) };
};

/**
 * Every ladder the exercise is on: its own (when it is a goal) first, then one per harder
 * exercise it is a step toward. Push-up can lead to a handstand push-up and a one-arm push-up.
 */
export const laddersFor = <T extends Linked>(exercise: T, all: T[]): Ladder<T>[] => {
  const goals = [
    exercise,
    ...progressionsOf(exercise).flatMap(p => all.filter(e => e.id === p.of)),
  ];
  return goals.flatMap(goal => ladderTo(goal, exercise, all) ?? []);
};
