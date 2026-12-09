import { addWeeks } from "date-fns";
import { weekTotals } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const RUN_WEEKS = 5;
/** A lighter week is below 70% of the 4 weeks before (in tenths, so float error can't move the line) */
export const LIGHTER_TENTHS = 7;

export type MarkedWeek = { weekStart: Date; count: number; lighter: boolean };

/**
 * Full weeks from the first training set's week up to `now`'s week, each marked lighter or not.
 * The first 4 weeks have no 4 weeks before them and are never lighter.
 */
export const markedWeeks = ({ sets, now }: Pick<GuardrailInput, "sets" | "now">): MarkedWeek[] => {
  // reduce, not Math.min(...): years of sets would overflow the argument list
  const first = sets.reduce(
    (m, s) => (s.source === "log" ? m : Math.min(m, Date.parse(s.startedAt))),
    Infinity
  );
  if (first === Infinity) return [];
  const weeks = weekTotals(sets, new Date(first), now);
  return weeks.map((w, i) => {
    const prev = weeks.slice(Math.max(0, i - 4), i);
    const sum = prev.length === 4 ? prev.reduce((n, p) => n + p.count, 0) : 0;
    // count < 0.7 × sum / 4
    return { ...w, lighter: sum > 0 && w.count * 40 < sum * LIGHTER_TENTHS };
  });
};

/** The lighter weeks' Mondays (for the paused achievements spec) */
export const deloads = (input: Pick<GuardrailInput, "sets" | "now">) =>
  markedWeeks(input)
    .filter(w => w.lighter)
    .map(w => w.weekStart);

/** Full weeks back from last week until a lighter or empty week */
export const weeksWithoutDeload = (input: Pick<GuardrailInput, "sets" | "now">) => {
  const weeks = markedWeeks(input);
  let n = 0;
  for (let i = weeks.length - 1; i >= 0 && weeks[i].count > 0 && !weeks[i].lighter; i--) n++;
  return n;
};

export const deloadWarnings = (input: GuardrailInput): Warning[] => {
  const n = weeksWithoutDeload(input);
  if (n < RUN_WEEKS) return [];
  return [
    {
      rule: "deload",
      key: "deload",
      severity: "amber",
      subject: "Deload",
      title: "Time for a lighter week",
      reason: `${n} weeks in a row with no lighter week`,
      level: n,
      fix: { kind: "deload", until: addWeeks(input.now, 1).toISOString() },
    },
  ];
};
