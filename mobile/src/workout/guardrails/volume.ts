import { addWeeks } from "date-fns";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";
import { weeklyVolume } from "../progress/weeklyVolume";
import { QUIET_PATTERNS } from "./droppedOut";
import { illBetween, monday } from "./history";
import type { GuardrailInput, Warning } from "./types";

/** Fires above 130% of the average (in tenths, so float error can't move the line) */
export const JUMP_TENTHS = 13;
export const MIN_SETS = 6;
/** A pattern done now and then (mobility at 1 set a week) jumps by % on any real week */
export const MIN_AVG = 4;
/** "6 sets, average 5" is up 20% on one set: a jump needs this many sets more than the average */
export const MIN_JUMP = 4;

/**
 * The most sets a pattern's week can hold before its volume warning fires, so a suggestion can stay
 * under it. Null when the warning can't fire (a quiet pattern, or too low an average to compare).
 */
export const volumeCeiling = (pattern: string, avg: number): number | null =>
  QUIET_PATTERNS.includes(pattern) || avg < MIN_AVG
    ? null
    : Math.max(
        MIN_SETS - 1,
        Math.ceil(avg + MIN_JUMP) - 1,
        // In tenths like the warning, so float error can't move the line
        Math.floor((avg * JUMP_TENTHS + 1e-9) / 10)
      );

/**
 * Whether the 4 weeks before `now`'s week all come after the first working set (log results
 * don't count, as in weeklyVolume). The average counts weeks without sets as 0, so before that a
 * steady new user's third week reads as a jump. The first set's own week counts, mid-week or not.
 */
export const hasFourWeeks = (sets: GuardrailInput["sets"], now: Date) => {
  const first = sets.reduce(
    (min, s) => (s.source === "log" ? min : Math.min(min, Date.parse(s.startedAt))),
    Infinity
  );
  return first < addWeeks(monday(now), -3).getTime();
};

export const volumeWarnings = ({ sets, exercises, outcomes, now }: GuardrailInput): Warning[] => {
  const fourBack = addWeeks(monday(now), -4).getTime();
  if (!hasFourWeeks(sets, now)) return [];
  if (illBetween(outcomes, fourBack, now.getTime())) return [];
  const weekEnd = addWeeks(monday(now), 1).toISOString();
  return weeklyVolume(sets, exercises, now).rows.flatMap((r): Warning[] => {
    if (
      QUIET_PATTERNS.includes(r.pattern) ||
      r.avg < MIN_AVG ||
      r.thisWeek < MIN_SETS ||
      r.thisWeek - r.avg < MIN_JUMP ||
      r.thisWeek * 10 <= r.avg * JUMP_TENTHS
    )
      return [];
    const pct = Math.round(((r.thisWeek - r.avg) / r.avg) * 100);
    const label = PATTERN_LABEL[r.pattern as Pattern] ?? r.pattern;
    return [
      {
        rule: "volume",
        key: `volume:${r.pattern}`,
        severity: "amber",
        subject: label,
        title: `${label} up ${pct}%`,
        reason: `${r.thisWeek} sets this week, average ${Math.round(r.avg)}`,
        level: pct,
        weeks: { before: r.weeks, thisWeek: r.thisWeek },
        // avg × 11 / 10, not avg × 1.1: 10 × 1.1 is 11.000000000000002 and would ceil to 12
        fix: {
          kind: "cap",
          pattern: r.pattern,
          maxSets: Math.ceil((r.avg * 11) / 10) - r.thisWeek,
          weekEnd,
        },
      },
    ];
  });
};
