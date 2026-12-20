import type { ExerciseKind } from "../../db/types";
import { isStyleTag, parseSetTags } from "../setTags";
import { compareRest, compareSet, MIN_REST_SEC, sameStyle, type Trend } from "../vsLast";
import type { historySessions } from "./chart";

type Session = ReturnType<typeof historySessions>[number];

/** One History set against the same set number in the session before, as the workout screen colours it. */
export type SetVs = {
  reps: Trend | null;
  load: Trend | null;
  /** The rest before this set; null without one */
  rest: number | null;
  /** The rest before the same set in the session before */
  restLast: number | null;
  restTrend: Trend | null;
};

const restOf = (sec: number | null) => (sec != null && sec >= MIN_REST_SEC ? sec : null);
const styleOf = (tags: string | null) => parseSetTags(tags).tags.filter(isStyleTag);

/**
 * Each History session's sets against the next older session (sessions newest first, as
 * historySessions gives them). Log results are never compared, nor compared against.
 */
export const vsPrevious = (sessions: Session[], kind: ExerciseKind) => {
  const out = new Map<string, SetVs[]>();
  sessions.forEach((s, i) => {
    const prev = s.source === "log" ? undefined : sessions.slice(i + 1).find(p => p.source !== "log");
    out.set(
      s.workoutId,
      s.sets.map((segments, k) => {
        const rest = s.source === "log" ? null : restOf(s.rests[k]);
        const before = prev?.sets[k];
        const same = !!before && sameStyle(styleOf(s.tags[k]), styleOf(prev!.tags[k]));
        const trend =
          before && same
            ? compareSet({ warmup: false, segments }, { warmup: false, segments: before }, kind)
            : null;
        const restLast = before ? restOf(prev!.rests[k]) : null;
        return {
          reps: trend?.reps ?? null,
          load: trend?.load ?? null,
          rest,
          restLast,
          restTrend: compareRest(rest, restLast),
        };
      })
    );
  });
  return out;
};
