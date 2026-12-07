import type { ProgressSet } from "./types";

export type LadderRow = {
  exerciseId: string;
  /** When each session with a working set of this step started, oldest first */
  sessions: string[];
};

/**
 * A ladder's steps (easiest first) with the sessions done on each, for the ladder card: moving
 * up a step shows as the dots climbing a row, even when reps drop on the harder version.
 */
export const ladderRows = (stepIds: string[], sets: ProgressSet[]): LadderRow[] =>
  stepIds.map(exerciseId => {
    const starts = new Map<string, string>();
    for (const s of sets) if (s.exerciseId === exerciseId) starts.set(s.workoutId, s.startedAt);
    return { exerciseId, sessions: [...starts.values()].sort() };
  });

/** The time the card spans: the first session on any step to `now`; null with no sessions. */
export const ladderSpan = (rows: LadderRow[], now: Date): [number, number] | null => {
  const first = rows.flatMap(r => r.sessions).sort()[0];
  return first ? [Date.parse(first), Math.max(now.getTime(), Date.parse(first) + 86_400_000)] : null;
};
