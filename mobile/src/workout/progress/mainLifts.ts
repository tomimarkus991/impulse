import type { ProgressSet } from "./types";

/**
 * Exercises whose newest app workout had them in the routine's main section (spec 2.1). Notion,
 * calendar and log workouts don't count: imported rows default to "main", so their section says
 * nothing.
 */
export const mainLifts = (sets: ProgressSet[]): Set<string> => {
  const newest = new Map<string, { at: string; section: ProgressSet["section"] }>();
  for (const s of sets) {
    if (s.source !== "app") continue;
    const cur = newest.get(s.exerciseId);
    if (!cur || s.startedAt >= cur.at) newest.set(s.exerciseId, { at: s.startedAt, section: s.section });
  }
  return new Set([...newest].filter(([, v]) => v.section === "main").map(([id]) => id));
};
