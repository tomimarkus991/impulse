import type { IconName } from "../components/ui/Icon";

/**
 * What a target range trains. The routine editor picks one of these instead of a min and a max:
 * rep goals for rep exercises, hold goals (seconds) for timed ones.
 */
export type RepGoal = "strength" | "muscle" | "endurance";
export type HoldGoal = "short" | "medium" | "long";
export type Goal = RepGoal | HoldGoal;
/** The exercise kinds that have goals */
export type GoalKind = "reps" | "time";

type GoalInfo = { min: number; max: number; label: string; icon: IconName; color: string };

export const REP_GOALS: Record<RepGoal, GoalInfo> = {
  strength: { min: 3, max: 6, label: "Strength", icon: "barbell", color: "#ff6b35" },
  muscle: { min: 8, max: 12, label: "Muscle", icon: "bicep", color: "#0A84FF" },
  endurance: { min: 15, max: 30, label: "Endurance", icon: "battery-full", color: "#30D158" },
};

export const HOLD_GOALS: Record<HoldGoal, GoalInfo> = {
  short: { min: 5, max: 10, label: "Short", icon: "bolt", color: "#ff6b35" },
  medium: { min: 15, max: 30, label: "Medium", icon: "timer", color: "#0A84FF" },
  long: { min: 30, max: 60, label: "Long", icon: "hourglass", color: "#30D158" },
};

export const GOALS: Record<Goal, GoalInfo> = { ...REP_GOALS, ...HOLD_GOALS };

export const REP_GOAL_KEYS = Object.keys(REP_GOALS) as RepGoal[];
export const HOLD_GOAL_KEYS = Object.keys(HOLD_GOALS) as HoldGoal[];

/** The goals a kind of exercise picks from, shortest to longest */
export const goalKeys = (kind: GoalKind): Goal[] =>
  kind === "time" ? HOLD_GOAL_KEYS : REP_GOAL_KEYS;

const isHold = (goal: Goal): goal is HoldGoal => goal in HOLD_GOALS;

/**
 * The kind's goal whose range is exactly min–max, else "custom". Derived, not stored, so stepping
 * into a goal's range picks that goal too.
 */
export const goalOf = (
  min: number | null,
  max: number | null,
  kind: GoalKind = "reps"
): Goal | "custom" =>
  goalKeys(kind).find(g => GOALS[g].min === min && GOALS[g].max === max) ?? "custom";

/**
 * "Do 8–12 reps. Once every set reaches 12, add weight and start again at 8." A hold grows by
 * time, then a harder step: "Hold 5–10 s. Once every set reaches 10 s, move to a harder step…".
 */
export const goalHint = (goal: Goal) => {
  const { min, max } = GOALS[goal];
  return isHold(goal)
    ? `Hold ${min}–${max} s. Once every set reaches ${max} s, move to a harder step and start again at ${min} s.`
    : `Do ${min}–${max} reps. Once every set reaches ${max}, add weight and start again at ${min}.`;
};
