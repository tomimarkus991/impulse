import { rowSeconds } from "./warmupTimer/queue";
import type { SetDraft } from "./types";

/** The − / + steps a timed card offers; 5 s until another is picked */
export const TIME_STEPS = [5, 10, 15, 60] as const;
export type TimeStep = (typeof TIME_STEPS)[number];

const MIN_SEC = 5;

/** A timed row's seconds moved by `delta`, from what the timer plays (rowSeconds), never under 5 */
export const shiftedSeconds = (min: number | null, max: number | null, delta: number) =>
  Math.max(MIN_SEC, rowSeconds(min, max) + delta);

/**
 * The rows not done yet (index `from` on) moved by `delta`, each from its own seconds, for the
 * planned drafts. A null row has no ghost: it shows the target, which moves on its own.
 */
export const shiftedRows = (ghosts: (SetDraft | null)[], from: number, delta: number) =>
  ghosts.flatMap((g, index) =>
    index < from || !g
      ? []
      : [
          {
            index,
            draft: {
              ...g,
              segments: g.segments.map(s =>
                (s.seconds ?? 0) > 0 ? { ...s, seconds: Math.max(MIN_SEC, s.seconds! + delta) } : s
              ),
            },
          },
        ]
  );
