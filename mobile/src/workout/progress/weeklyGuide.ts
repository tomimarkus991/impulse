import { PATTERNS, type Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";
import type { PatternRow } from "./weeklyVolume";

/** A suggested range of working sets a week; no max means "at least". */
export type WeekTarget = { min: number; max: number | null };

/**
 * Suggested working sets a week per pattern for a calisthenics routine. A first guess, not from
 * research: change freely. Patterns without one (arms, cardio) get no band and no advice.
 */
export const WEEK_TARGET: Record<Pattern, WeekTarget | null> = {
  vertical_pull: { min: 6, max: 10 },
  horizontal_pull: { min: 6, max: 10 },
  vertical_push: { min: 6, max: 10 },
  horizontal_push: { min: 6, max: 10 },
  straight_arm: { min: 3, max: 6 },
  arms: null,
  legs: { min: 8, max: 15 },
  core: { min: 4, max: 8 },
  wrist_forearm: { min: 2, max: 6 },
  mobility: { min: 3, max: null },
  cardio: null,
};

export const targetOf = (pattern: string) => WEEK_TARGET[pattern as Pattern] ?? null;

export type TargetStatus = "under" | "in" | "over";

export const targetStatus = (sets: number, t: WeekTarget | null): TargetStatus | null =>
  !t ? null : sets < t.min ? "under" : t.max != null && sets > t.max ? "over" : "in";

export const rangeText = (t: WeekTarget) => (t.max == null ? `${t.min}+` : `${t.min}–${t.max}`);

/** The week's rows plus a 0 row for every pattern with a target, in PATTERNS order. */
export const withTargets = (rows: PatternRow[]): PatternRow[] =>
  PATTERNS.flatMap(p => {
    const row = rows.find(r => r.pattern === p);
    if (row) return [row];
    return targetOf(p) ? [{ pattern: p, thisWeek: 0, avg: 0, weeks: [0, 0, 0, 0] }] : [];
  });

const num = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));
const name = (p: string) => PATTERN_LABEL[p as Pattern] ?? p;
const PUSH = ["vertical_push", "horizontal_push"];

export type AdviceItem = { pattern: string; status: "under" | "over"; text: string };

/**
 * Up to `max` lines on what the week needs: patterns with no sets first, then the furthest under
 * their range, then any over it. `past` words them for a week that's over.
 */
export const adviceItems = (
  rows: PatternRow[],
  push: number,
  pull: number,
  past: boolean,
  max = 3
): AdviceItem[] => {
  const lines: (AdviceItem & { rank: number })[] = [];
  for (const r of rows) {
    const t = targetOf(r.pattern);
    const status = targetStatus(r.thisWeek, t);
    if (!t || !status || status === "in") continue;
    if (status === "under") {
      const gap = Math.ceil(t.min - r.thisWeek);
      const text =
        r.thisWeek === 0
          ? past
            ? `${name(r.pattern)}: 0 sets, ${gap} short of the range`
            : `${name(r.pattern)}: 0 sets. Add ${gap} to reach the range`
          : past
            ? `${name(r.pattern)}: ${num(r.thisWeek)} sets, ${gap} short of ${t.min}`
            : `${name(r.pattern)}: ${gap} more ${gap === 1 ? "set" : "sets"} to reach ${t.min}`;
      lines.push({
        pattern: r.pattern,
        status: "under",
        text,
        rank: (r.thisWeek === 0 ? 1000 : 0) + gap,
      });
    } else {
      const pullShort = PUSH.includes(r.pattern) && push > pull;
      const text = `${name(r.pattern)}: ${num(r.thisWeek)} ${past ? "was" : "is"} above ${t.max}${
        pullShort ? ". Pulling needs the sets more" : ""
      }`;
      lines.push({ pattern: r.pattern, status: "over", text, rank: -1 });
    }
  }
  return lines
    .sort((a, b) => b.rank - a.rank)
    .slice(0, max)
    .map(({ pattern, status, text }) => ({ pattern, status, text }));
};

/** The lines' text alone */
export const weekAdvice = (
  rows: PatternRow[],
  push: number,
  pull: number,
  past: boolean,
  max = 3
) => adviceItems(rows, push, pull, past, max).map(i => i.text);

/** Under the push / pull bar: how far pull is from matching push. Null with no push or pull sets. */
export const balanceAdvice = (push: number, pull: number, past: boolean) => {
  if (push + pull === 0) return null;
  if (pull >= push) return { even: true, text: past ? "Pull matched push" : "Pull matches push" };
  const gap = Math.ceil(push - pull);
  return {
    even: false,
    text: past
      ? `Pull was ${gap} ${gap === 1 ? "set" : "sets"} short of push`
      : `${gap} more pull ${gap === 1 ? "set" : "sets"} to even it`,
  };
};
