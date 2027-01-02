/** Streak lengths in weeks worth a badge, shown five at a time */
const FIRST = [4, 8, 12, 26, 52, 78, 104, 156, 208, 260];
/** Past the last one, a milestone every year */
const YEAR = 52;
const SET = 5;

/** The milestones up to and including the first one past `weeks` */
const ladder = (weeks: number) => {
  const out = [...FIRST];
  while (out[out.length - 1] <= weeks) out.push(out[out.length - 1] + YEAR);
  // Whole sets, so the last set shown is never short
  while (out.length % SET) out.push(out[out.length - 1] + YEAR);
  return out;
};

export type MilestoneProgress = {
  /** The next milestone to reach */
  next: number;
  /** Weeks left to the next milestone */
  toGo: number;
  /** Share of the way from the previous milestone (or 0) to the next, 0 to 1 */
  progress: number;
  /** Milestones the current streak has reached */
  reached: number[];
  /** The five badges on show: the set holding the next milestone, so a finished set moves on */
  shown: number[];
};

/** Where a streak of `current` weeks stands against the milestones. */
export const milestoneProgress = (current: number): MilestoneProgress => {
  const all = ladder(current);
  const at = all.findIndex(m => current < m);
  const next = all[at];
  const reached = all.slice(0, at);
  const prev = reached.length ? reached[reached.length - 1] : 0;
  const from = Math.floor(at / SET) * SET;
  return {
    next,
    toGo: next - current,
    progress: (current - prev) / (next - prev),
    reached,
    shown: all.slice(from, from + SET),
  };
};
