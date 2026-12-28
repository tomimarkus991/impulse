import { differenceInCalendarWeeks } from "date-fns";
import { readinessLevel } from "../readiness";
import { FEEL_TAGS, parseSetTags, TAG_LABEL } from "../setTags";
import { heldSeconds, reserveLabel } from "../reserve";
import type { SegmentDraft } from "../types";
import type { ProgressSet } from "./types";

/**
 * What was logged around a session, for the chart's hold readout: how ready you felt, the
 * workout's RPE, the best set's feel tags and its rest. "Tired · Effort 8/10 · 2 left · Hard · 45 s rest", or
 * null when none of it was logged, so a low point can explain itself.
 */
export const sessionContext = (
  best: Pick<ProgressSet, "readiness" | "rpe" | "tags" | "restSec" | "reserve"> & {
    segments?: SegmentDraft[];
  }
): string | null => {
  const tags = parseSetTags(best.tags).tags.filter(t =>
    (FEEL_TAGS as readonly string[]).includes(t)
  );
  // A set with no reps is a hold: its reserve is in seconds. ProgressSet has no kind; use one if it gets it
  const segments = best.segments ?? [];
  const hold = segments.length > 0 && segments.every(s => s.reps == null);
  const reserve =
    best.reserve != null
      ? reserveLabel(hold ? "time" : "reps", hold ? heldSeconds(segments) : 0, best.reserve)
      : null;
  const parts = [
    readinessLevel(best.readiness ?? null)?.label,
    best.rpe != null ? `Effort ${best.rpe}/10` : null,
    reserve,
    ...tags.map(t => TAG_LABEL[t]),
    best.restSec != null ? `${best.restSec} s rest` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
};

/** No PR this many weeks, while still training the exercise, says it has stalled. */
const STALL_WEEKS = 6;
/** Trained in the last this many weeks counts as still training it. */
const RECENT_WEEKS = 3;

/**
 * Weeks since the exercise's last PR, when it has stalled: 6 or more, and a session in the last
 * 3 weeks (an exercise left alone isn't stalling). Null otherwise, or with no PR yet.
 */
export const stalledWeeks = (lastPrAt: string | null, lastSessionAt: string | null, now: Date) => {
  if (!lastPrAt || !lastSessionAt) return null;
  if (differenceInCalendarWeeks(now, new Date(lastSessionAt), { weekStartsOn: 1 }) > RECENT_WEEKS)
    return null;
  const weeks = differenceInCalendarWeeks(now, new Date(lastPrAt), { weekStartsOn: 1 });
  return weeks >= STALL_WEEKS ? weeks : null;
};
