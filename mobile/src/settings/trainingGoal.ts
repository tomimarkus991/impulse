import { useSyncExternalStore } from "react";
import { Storage } from "expo-sqlite/kv-store";
import { PATTERNS, type Pattern } from "../db/types";
import {
  inGoalOrder,
  isNamedGoal,
  MODES,
  WEEK_TARGET,
  type GoalSetting,
  type Mode,
  type NamedGoal,
} from "../workout/progress/patternModes";

const KEY = "progress.trainingGoal";

// A fresh object each time, so a caller changing one never changes the default
const balanced = (): GoalSetting => ({ goals: [] });

const namedGoals = (v: unknown): NamedGoal[] =>
  Array.isArray(v) ? inGoalOrder(v.filter(isNamedGoal)) : [];

// Arms and cardio have no range, so a mode for them means nothing
const cleanModes = (modes: unknown) => {
  const saved =
    typeof modes === "object" && modes != null ? (modes as Record<string, unknown>) : {};
  const clean: Partial<Record<Pattern, Mode>> = {};
  for (const p of PATTERNS) {
    const m = saved[p];
    if (WEEK_TARGET[p] && MODES.includes(m as Mode)) clean[p] = m as Mode;
  }
  return clean;
};

const custom = (modes: unknown, from: NamedGoal[]): GoalSetting =>
  from.length
    ? { goals: [], custom: true, modes: cleanModes(modes), from }
    : { goals: [], custom: true, modes: cleanModes(modes) };

/**
 * The saved goal from its JSON, cleaned up: anything it can't use (a goal, mode or pattern that
 * doesn't exist, say from an older version) is dropped, and an unreadable value means balanced.
 * The one-goal shape saved before several goals could be picked, `{ goal, modes, from }`, is still
 * read, so nobody loses their goal.
 */
export const parseTrainingGoal = (raw: string | null): GoalSetting => {
  if (raw == null) return balanced();
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return balanced();
  }
  if (typeof v !== "object" || v == null) return balanced();
  const { goals, custom: isCustom, goal, modes, from } = v as Record<string, unknown>;
  if ("goal" in v) {
    if (goal === "custom") return custom(modes, namedGoals([from]));
    return { goals: namedGoals([goal]) };
  }
  if (isCustom === true) return custom(modes, namedGoals(from));
  return { goals: namedGoals(goals) };
};

/** The training goal that sets each pattern's mode on the week card. Balanced until one is picked. */
export const getTrainingGoal = (): GoalSetting => {
  try {
    return parseTrainingGoal(Storage.getItemSync(KEY));
  } catch {
    return balanced();
  }
};

// Every card that reads the goal redraws when it changes, so none shows an old goal's advice
const listeners = new Set<() => void>();
let current: GoalSetting | null = null;

export const setTrainingGoal = (s: GoalSetting) => {
  current = s;
  try {
    Storage.setItemSync(KEY, JSON.stringify(s));
  } catch {
    // Not saved: the week card opens on the last saved goal next time
  }
  listeners.forEach(l => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
// The same object until the goal changes, as useSyncExternalStore needs
const snapshot = () => (current ??= getTrainingGoal());

/** The training goal, redrawing the caller whenever any card changes it. */
export const useTrainingGoal = () => useSyncExternalStore(subscribe, snapshot);
