import { levelRank } from "./levels";
import { isStarted } from "./toGo";
import type { BadgeKind, BadgeState } from "./types";

export const KIND_ORDER: BadgeKind[] = ["skill", "strength", "consistency", "smart"];
export const KIND_TITLE: Record<BadgeKind, string> = {
  skill: "Skill unlocks",
  strength: "Strength",
  consistency: "Consistency",
  smart: "Smart training",
};

/** Spec 2.2: a group's unlocked steps plus its first locked one; ungrouped badges always show. */
export const visible = (states: BadgeState[]) => {
  const shownNext = new Set<string>();
  return states.filter(s => {
    const g = s.badge.group;
    if (!g || s.unlockedAt) return true;
    if (shownNext.has(g)) return false;
    shownNext.add(g);
    return true;
  });
};

/** Unlocked first, newest first; then locked, highest progress first. */
export const groupStates = (states: BadgeState[]) =>
  [...states].sort((a, b) => {
    if (a.unlockedAt && b.unlockedAt) return b.unlockedAt.localeCompare(a.unlockedAt);
    if (a.unlockedAt) return -1;
    if (b.unlockedAt) return 1;
    return b.progress - a.progress;
  });

/** "n of m unlocked" counts every step of every badge. */
export const unlockedCount = (states: BadgeState[]) => ({
  unlocked: states.filter(s => s.unlockedAt).length,
  total: states.length,
});

/** The visible locked badge with the most progress, for the Progress tab card. */
export const nextClosest = (states: BadgeState[]) =>
  groupStates(visible(states).filter(s => !s.unlockedAt))[0] ?? null;

/** The newest unlocks, newest first. */
export const newest = (states: BadgeState[], n: number) =>
  groupStates(states.filter(s => s.unlockedAt)).slice(0, n);

/** Unlocked or made Shiny by `workoutId` (spec 4 "New"); week-based badges never are. */
export const isNew = (s: BadgeState, workoutId: string) =>
  !s.badge.quiet &&
  s.unlockedAt != null &&
  (s.earnedBy?.workoutId === workoutId || s.shinyBy?.workoutId === workoutId);

/** Highest level first. */
export const byLevel = (states: BadgeState[]) =>
  [...states].sort((a, b) => levelRank(b.badge.level) - levelRank(a.badge.level));

export const isGoal = (s: BadgeState) => s.badge.source.type === "goal";

/** A group's cards on the page (spec 2.2): its badges, then the user's goals, each part sorted. */
export const kindCards = (states: BadgeState[], kind: BadgeKind) => {
  const all = states.filter(s => s.badge.kind === kind);
  return [...groupStates(visible(all.filter(s => !isGoal(s)))), ...groupStates(all.filter(isGoal))];
};

/**
 * "Your 3rd Advanced badge" (spec 5): its place among unlocked badges of its level; null while
 * locked. Badges from the same workout share a time, so those count in catalogue order.
 */
export const levelOrdinal = (states: BadgeState[], s: BadgeState) => {
  const at = s.unlockedAt;
  if (at == null) return null;
  const mine = states.indexOf(s);
  return states.filter(
    (x, i) =>
      x.badge.level === s.badge.level &&
      x.unlockedAt != null &&
      (x.unlockedAt < at || (x.unlockedAt === at && i <= mine))
  ).length;
};

/**
 * The page by status: started badges closest first, every unlock newest first, and the rest.
 * A group (ladder) shows only its next locked step, as in `visible`.
 */
export const statusGroups = (states: BadgeState[]) => {
  const shown = visible(states);
  return {
    inProgress: shown.filter(isStarted).sort((a, b) => b.progress - a.progress),
    unlocked: groupStates(states.filter(s => s.unlockedAt)),
    locked: shown.filter(s => !s.unlockedAt && !isStarted(s)),
  };
};
