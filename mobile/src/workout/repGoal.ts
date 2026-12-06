/** What a rep range trains. The routine editor picks one of these instead of a min and a max. */
export type RepGoal = "strength" | "muscle" | "endurance";

export const REP_GOALS: Record<
  RepGoal,
  { min: number; max: number; label: string; emoji: string; color: string }
> = {
  strength: { min: 3, max: 6, label: "Strength", emoji: "🏋️", color: "#ff6b35" },
  muscle: { min: 8, max: 12, label: "Muscle", emoji: "💪", color: "#0A84FF" },
  endurance: { min: 15, max: 30, label: "Endurance", emoji: "🔋", color: "#30D158" },
};

export const REP_GOAL_KEYS = Object.keys(REP_GOALS) as RepGoal[];

/**
 * The goal whose range is exactly min–max, else "custom". Derived, not stored, so stepping into a
 * goal's range picks that goal too.
 */
export const goalOf = (min: number | null, max: number | null): RepGoal | "custom" =>
  REP_GOAL_KEYS.find(g => REP_GOALS[g].min === min && REP_GOALS[g].max === max) ?? "custom";

/** "Do 8–12 reps. Once every set reaches 12, add weight and start again at 8." */
export const goalHint = (goal: RepGoal) => {
  const { min, max } = REP_GOALS[goal];
  return `Do ${min}–${max} reps. Once every set reaches ${max}, add weight and start again at ${min}.`;
};
