import type { ExerciseKind } from "../db/types";
import { formatSeconds, formatSecondsPlus, MAX_TARGET } from "./formatTarget";
import { goalText } from "./goalBar";
import { reached } from "./progression";
import { exerciseRows } from "./sessionFlow";
import type { SetDraft } from "./types";

/**
 * The "next" box above the workout's next set: one target to follow, the rule behind it and what
 * the same set did before. A tendon plan aims at the goal's bottom to two above it, stopping 2–3
 * reps short (the bottom is what keeps a session clean); any other exercise matches or beats the
 * row's planned value (last time's, or the bump's), capped at the goal's top.
 */
export type NextTarget = {
  /** "Next · Set 2 of 3 · +10 kg" */
  head: string;
  /** "8–10 reps", "10+ reps", "45s+" */
  aim: string;
  /** "Stop with 2–3 reps left in the tank" on a plan; null when nothing more to say */
  rule: string | null;
  /** "Last time set 2: 9", only when the row holds another number; today's sets sit right above */
  history: string | null;
};

export const PLAN_RULE = "Stop with 2–3 reps left in the tank";
export const WARMUP_RULE = "Easy, just get the feel";
/** A plan's aim runs from the goal's bottom this many reps up */
const PLAN_SPAN = 2;

/** A plan's rep range: the goal's bottom to two above it, capped at the top ("8–10") */
export const planRange = (targetMin: number | null, targetMax: number | null) => {
  if (targetMin == null || targetMin <= 0) return null;
  const top = targetMax != null && targetMax !== MAX_TARGET ? targetMax : null;
  const hi =
    top != null ? Math.max(targetMin, Math.min(targetMin + PLAN_SPAN, top)) : targetMin + PLAN_SPAN;
  return { lo: targetMin, hi, text: hi > targetMin ? `${targetMin}–${hi}` : String(targetMin) };
};

/**
 * A plan exercise's planned rows, with each work set's reps moved into the plan's range: last
 * time's 7 becomes 8, a 12 becomes 10. Warm-ups and other kinds stay as they are.
 */
export const planGhostRows = (
  rows: (SetDraft | null)[],
  kind: ExerciseKind,
  targetMin: number | null,
  targetMax: number | null
) => {
  const range = kind === "reps" ? planRange(targetMin, targetMax) : null;
  if (!range) return rows;
  return rows.map(r =>
    r && !r.warmup
      ? {
          ...r,
          segments: r.segments.map(s =>
            s.kind === "full" && s.reps != null
              ? { ...s, reps: Math.min(range.hi, Math.max(range.lo, s.reps)) }
              : s
          ),
        }
      : r
  );
};

const valueOf = (s: SetDraft | null, kind: ExerciseKind) => (s ? reached(s, kind) : 0);

export const nextSetTarget = ({
  kind,
  targetMin,
  targetMax,
  ghost,
  addedKg,
  plan,
  setNo,
  setCount,
  last,
}: {
  kind: ExerciseKind;
  targetMin: number | null;
  targetMax: number | null;
  /** The row's planned set, as ✓ would log it */
  ghost: SetDraft | null;
  /** A bodyweight exercise: its kg is added kg ("+10 kg") */
  addedKg: boolean;
  /** The exercise has an active tendon plan */
  plan: boolean;
  /** The work set's number, and how many the card has */
  setNo: number;
  setCount: number;
  /** Last time's set with the same number */
  last: SetDraft | null;
}): NextTarget | null => {
  if (kind !== "reps" && kind !== "time") return null;
  const fmt = (n: number) => (kind === "time" ? formatSeconds(n) : String(n));
  const unit = kind === "reps" ? " reps" : "";
  const top = targetMax != null && targetMax !== MAX_TARGET ? targetMax : null;
  const planned = valueOf(ghost, kind);
  const min = targetMin != null && targetMin > 0 ? targetMin : null;
  const range = plan && kind === "reps" ? planRange(targetMin, targetMax) : null;
  const lastValue = valueOf(last, kind);
  let aim: string | null;
  if (range) {
    aim = `${range.text} reps`;
  } else if (planned > 0 && lastValue > planned) {
    // Below last time, the set was eased today (a pain ease off, an ease back in): that's the aim
    aim = `${fmt(planned)}${unit}`;
  } else if (planned > 0) {
    // Below the goal, last time's number isn't the aim: the goal's bottom is
    aim =
      top != null && planned >= top
        ? `${fmt(top)}${unit}`
        : kind === "time"
          ? formatSecondsPlus(min != null && planned < min ? min : planned)
          : `${planned < (min ?? 0) ? min : planned}+${unit}`;
  } else {
    aim = goalText(kind, targetMin, targetMax)?.replace(/^Goal /, "") ?? null;
  }
  if (!aim) return null;
  const kg = ghost?.segments[0]?.loadKg ?? 0;
  const kgPart = kg > 0 ? ` · ${addedKg ? "+" : ""}${kg} kg` : "";
  // The row already shows last time's number when it's prefilled with it. Today's earlier sets
  // aren't repeated: they're the rows right above the box
  const history =
    lastValue > 0 && lastValue !== planned ? `Last time set ${setNo}: ${fmt(lastValue)}` : null;
  return {
    head: `Next · Set ${setNo} of ${setCount}${kgPart}`,
    aim,
    rule: plan && kind === "reps" ? PLAN_RULE : null,
    history,
  };
};

/** The next warm-up set's box: its place, the set as text ("3 reps · +5 kg") and the easy rule */
export const warmupTarget = (
  index: number,
  total: number,
  text: string,
  kind: ExerciseKind = "reps"
): NextTarget => ({
  head: `Next · Warm-up ${index} of ${total}`,
  // A bare count reads as reps: "4" → "4 reps", "3 · +5 kg" → "3 reps · +5 kg"
  aim: kind === "reps" ? text.replace(/^(\d+)(?=$| ·)/, "$1 reps") : text,
  rule: WARMUP_RULE,
  history: null,
});

/**
 * Where a card row stands among the work sets: its number, how many there are, and its planned
 * set (a row past the planned ones repeats the last). Null for a warm-up or a missing row.
 */
export const workRowOf = (
  sets: { warmup: boolean }[],
  ghosts: (SetDraft | null)[],
  rowIndex: number
) => {
  const rows = exerciseRows(sets, ghosts.length);
  const row = rows[rowIndex];
  if (!row || row.label === "W") return null;
  return {
    setNo: Number(row.label),
    setCount: rows.filter(r => r.label !== "W").length,
    ghost: row.ghostIndex == null ? null : (ghosts[row.ghostIndex] ?? ghosts.at(-1) ?? null),
  };
};

/**
 * The rest bar's one line about what comes next: "Next: Pull-up · Set 2 of 3 · 8–10 reps · +10 kg"
 * or "Next: Pull-up · Warm-up 2 of 3 · 3 reps · +5 kg"
 */
export const nextLine = (name: string, t: NextTarget) => {
  const [, place, kg] = t.head.split(" · ");
  return [`Next: ${name}`, place, t.aim, kg].filter(Boolean).join(" · ");
};

/**
 * The tendon plan's max test set (TendonPlanSheet's Test now), in place of its next-set box: the
 * same head and kg, as many clean reps, and the word that the plan setup comes back after it.
 */
export const maxTestTarget = (t: NextTarget): NextTarget => ({
  head: t.head.replace(/^Next/, "Max test"),
  aim: "Max reps",
  rule: null,
  history: "As many clean reps, stop 1 before failing. The plan setup comes back after this set.",
});
