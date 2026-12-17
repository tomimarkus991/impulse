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

export const volumeWarnings = ({ sets, exercises, outcomes, now }: GuardrailInput): Warning[] => {
  const fourBack = addWeeks(monday(now), -4).getTime();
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
