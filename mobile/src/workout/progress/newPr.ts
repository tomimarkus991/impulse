import type { ProgressEvent } from "./records";
import type { ProgressSet } from "./types";

export type NewPrCardData = { workoutId: string; events: ProgressEvent[] };
export type NewPrState = { dot: boolean; card: NewPrCardData | null };

/**
 * The tab dot and the New PR card (spec 1.4, 2.2). A main-lift PR is a pr or no_band event of a
 * main lift outside a log result. `events` are newest first; `seenAt` is null until the first
 * visit is recorded, so old PRs never light the dot.
 */
export const newPrState = ({
  events,
  sets,
  main,
  seenAt,
  dismissed,
}: {
  events: ProgressEvent[];
  sets: ProgressSet[];
  main: Set<string>;
  seenAt: string | null;
  dismissed: string | null;
}): NewPrState => {
  const prs = events.filter(
    e => (e.type === "pr" || e.type === "no_band") && e.source !== "log" && main.has(e.exerciseId)
  );
  const dot = seenAt != null && prs.some(e => (e.finishedAt ?? e.startedAt) > seenAt);
  const newest = prs[0];
  if (!newest || newest.workoutId === dismissed) return { dot, card: null };
  const later = sets.some(
    s => s.source === "app" && s.workoutId !== newest.workoutId && s.startedAt > newest.startedAt
  );
  if (later) return { dot, card: null };
  return { dot, card: { workoutId: newest.workoutId, events: prs.filter(e => e.workoutId === newest.workoutId) } };
};
