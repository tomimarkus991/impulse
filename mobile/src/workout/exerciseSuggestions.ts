import type { Pattern, SelectExercise } from "../db/types";
import seed from "../db/seed/exercises.json";
import { isWarmup } from "../db/seed/library";
import { exerciseLevelDistance, type Level } from "./levelRank";
import { isWarmupName } from "./warmupRoutine";

const PUSH: Pattern[] = ["vertical_push", "horizontal_push"];
const PULL: Pattern[] = ["vertical_pull", "horizontal_pull", "straight_arm"];

/** Preset names the app knows, matched case-insensitively, and the patterns they train. */
const BY_NAME: Record<string, Pattern[]> = {
  push: PUSH,
  pull: PULL,
  legs: ["legs"],
  "lower body": ["legs"],
  "upper body": [...PULL.slice(0, 2), ...PUSH],
  "full body": ["vertical_pull", "horizontal_push", "legs", "core"],
  core: ["core"],
  mobility: ["mobility"],
};

/** The patterns to suggest for a preset, or null when its name isn't one the app knows. */
export const suggestedPatterns = (presetTitle: string): Pattern[] | null =>
  BY_NAME[presetTitle.trim().toLowerCase()] ?? null;

// The seed file lists exercises in a sensible order (Pull-up before its harder variations)
export const SEED_ORDER = new Map(seed.map((e, i) => [e.id, i]));

/**
 * Up to `max` exercises for the preset, skipping ones already in it and archived ones.
 * A preset named Warm-up gets the library's warm-up exercises, in seed order.
 * Patterns take turns, so "Upper body" gets both pulls and pushes rather than only pulls.
 * The app's own exercises come first in their seed order; the user's own follow by name.
 * With a level, the exercises nearer it come first in each pattern (levelRank); none is dropped.
 */
export const suggestExercises = (
  presetTitle: string,
  exercises: SelectExercise[],
  addedIds: string[],
  max = 32,
  level: Level | null = null
): SelectExercise[] => {
  const added = new Set(addedIds);
  const rank = (e: SelectExercise) => SEED_ORDER.get(e.id) ?? Number.MAX_SAFE_INTEGER;
  if (isWarmupName(presetTitle))
    return exercises
      .filter(e => isWarmup(e.id) && !e.archived && !added.has(e.id))
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, max);
  const patterns = suggestedPatterns(presetTitle);
  if (!patterns) return [];
  const queues = patterns.map(p =>
    exercises
      .filter(e => e.pattern === p && !e.archived && !added.has(e.id))
      .sort(
        (a, b) =>
          exerciseLevelDistance(level, a) - exerciseLevelDistance(level, b) ||
          rank(a) - rank(b) ||
          a.name.localeCompare(b.name)
      )
  );
  const picked: SelectExercise[] = [];
  while (picked.length < max && queues.some(q => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next && picked.length < max) picked.push(next);
    }
  }
  return picked;
};

/**
 * The other exercises of the same movement pattern, for "Swap exercise": the app's own first in
 * their seed order, then the user's own by name. Archived ones are left out.
 */
export const samePattern = (exercise: SelectExercise, exercises: SelectExercise[]) => {
  const rank = (e: SelectExercise) => SEED_ORDER.get(e.id) ?? Number.MAX_SAFE_INTEGER;
  return exercises
    .filter(e => e.pattern === exercise.pattern && e.id !== exercise.id && !e.archived)
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
};
