/** Streak lengths in weeks worth a badge */
export const MILESTONES = [4, 8, 12, 26, 52] as const;

export type MilestoneProgress = {
  /** The next milestone to reach, or null once every one is reached */
  next: number | null;
  /** Weeks left to the next milestone; 0 past every milestone */
  toGo: number;
  /** Share of the way from the previous milestone (or 0) to the next, 0 to 1 */
  progress: number;
  /** Milestones the current streak has reached */
  reached: number[];
};

/** Where a streak of `current` weeks stands against the milestones. */
export const milestoneProgress = (current: number): MilestoneProgress => {
  const reached = MILESTONES.filter(m => current >= m);
  const next = MILESTONES.find(m => current < m) ?? null;
  if (next === null) return { next, toGo: 0, progress: 1, reached };
  const prev = reached.length ? reached[reached.length - 1] : 0;
  return { next, toGo: next - current, progress: (current - prev) / (next - prev), reached };
};
