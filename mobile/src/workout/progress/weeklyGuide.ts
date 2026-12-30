import { PATTERNS, type Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";
import { modeRange, WEEK_TARGET, type Mode, type WeekTarget } from "./patternModes";
import type { PatternRow } from "./weeklyVolume";

export { WEEK_TARGET, type WeekTarget } from "./patternModes";

/** Each pattern's mode, from the training goal. A missing map or pattern counts as normal. */
export type PatternModes = Partial<Record<Pattern, Mode>>;

const modeOf = (pattern: string, modes?: PatternModes): Mode =>
  modes?.[pattern as Pattern] ?? "normal";

/** The pattern's range in its mode; without modes, the normal range, as before goals existed. */
export const targetOf = (pattern: string, modes?: PatternModes) => {
  const t = WEEK_TARGET[pattern as Pattern];
  return t ? modeRange(t, modeOf(pattern, modes)) : null;
};

export type TargetStatus = "under" | "in" | "over";

/**
 * Where the sets sit against the range. In maintain, more than the max is still "in": the range is
 * the least dose that holds strength, and doing more is never a problem.
 */
export const targetStatus = (
  sets: number,
  t: WeekTarget | null,
  mode?: Mode
): TargetStatus | null =>
  !t
    ? null
    : sets < t.min
      ? "under"
      : t.max != null && sets > t.max && mode !== "maintain"
        ? "over"
        : "in";

/**
 * The week card's word for where the sets sit: "3 short", "1 over", "in range", or on maintain
 * "at least 2", where more is never a problem. `ok` is green, else orange.
 */
export const statusWord = (sets: number, t: WeekTarget | null, mode?: Mode) => {
  const status = targetStatus(sets, t, mode);
  if (!t || !status) return null;
  if (status === "under") return { ok: false, text: `${Math.ceil(t.min - sets)} short` };
  if (status === "over") return { ok: false, text: `${Math.ceil(sets - t.max!)} over` };
  return { ok: true, text: mode === "maintain" ? `at least ${t.min}` : "in range" };
};

export const rangeText = (t: WeekTarget) => (t.max == null ? `${t.min}+` : `${t.min}–${t.max}`);

/** A pattern's weekly range in `mode`, for the goal and mode sheets: "6–10 sets a week"; null without one */
export const weekRangeText = (pattern: Pattern, mode: Mode) => {
  const t = WEEK_TARGET[pattern];
  return t ? `${rangeText(modeRange(t, mode))} sets a week` : null;
};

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
 * their range, then any over it. `past` words them for a week that's over. `modes` sets each
 * pattern's range.
 */
export const adviceItems = (
  rows: PatternRow[],
  push: number,
  pull: number,
  past: boolean,
  max = 3,
  modes?: PatternModes
): AdviceItem[] => {
  const lines: (AdviceItem & { rank: number })[] = [];
  for (const r of rows) {
    const t = targetOf(r.pattern, modes);
    const status = targetStatus(r.thisWeek, t, modeOf(r.pattern, modes));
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
  max = 3,
  modes?: PatternModes
) => adviceItems(rows, push, pull, past, max, modes).map(i => i.text);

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
