import { differenceInCalendarDays, format, parseISO } from "date-fns";
import type { LoadStyle } from "../db/types";
import { fromYmd } from "./guardrails/history";
import { kgText, planDefaults, stepWhy, type PlanForm } from "./loadPlan";
import { defaultSegments } from "./planWorkout";
import { fillBodyweight, setScore } from "./progress/strength";
import type { BandInfo, ProgressSet } from "./progress/types";
import type { SetDraft } from "./types";

/**
 * A new tendon plan's prefill from the exercise's history (spec: Start). The setup sheet shows the
 * best set ever, the latest workout's best set and an estimated max from the last 6 weeks. The
 * start is the kg the estimate says can be done for the bottom of the rep range, stopping 2–3 reps
 * short; the target is the old best when it is higher; well below the old best, the climb back is
 * quicker. With no heavy set lately the estimate is shaky, so the sheet offers a test set first.
 */

/** How far back the estimate looks */
export const ESTIMATE_WEEKS = 6;
/** Reps left in the tank on a plan set: the middle of "stop 2–3 reps short" */
const RESERVE_REPS = 2.5;
/** A set with this many reps or fewer makes the estimate trustworthy */
export const HEAVY_REPS = 8;
/** A start below this share of the old best kg climbs back a week a step */
const COMEBACK_SHARE = 0.85;
/** Reps of the test set's kg, and of each warm-up before it */
const TEST_REPS = 5;
const TEST_WARMUP_REPS = 3;
const TEST_WARMUP_SHARES = [0.45, 0.75];

export type Ctx = { loadStyle: LoadStyle; bands: Map<string, BandInfo> };

/** A set as the history box names it: its kg (added kg on bodyweight), reps and day */
export type HistorySet = {
  kg: number;
  reps: number;
  /** The workout's start, ISO */
  startedAt: string;
  /** Total moved × (1 + reps / 30): bodyweight + added kg on a bodyweight move */
  score: number;
};

/** A set's heaviest full segment with reps: its kg and the most reps at that kg */
const topSegment = (s: ProgressSet) => {
  const full = s.segments.filter(g => g.kind === "full" && (g.reps ?? 0) >= 1);
  if (!full.length) return null;
  const kg = Math.max(...full.map(g => g.loadKg ?? 0));
  const reps = Math.max(...full.filter(g => (g.loadKg ?? 0) === kg).map(g => g.reps ?? 0));
  return { kg, reps };
};

const asHistory = (s: ProgressSet, ctx: Ctx): HistorySet | null => {
  const top = topSegment(s);
  const score = setScore(s, ctx.loadStyle, ctx.bands);
  return top && score != null ? { ...top, startedAt: s.startedAt, score } : null;
};

const bestOf = (xs: HistorySet[]) =>
  xs.reduce<HistorySet | null>((b, x) => (b == null || x.score > b.score ? x : b), null);

/** The best set ever, by estimated max: the sheet's "Best ever" and the Goals card's. `sets` oldest first */
export const bestSetEver = (sets: ProgressSet[], ctx: Ctx) =>
  bestOf(
    fillBodyweight(sets).flatMap(s => {
      const h = asHistory(s, ctx);
      return h ? [h] : [];
    })
  );

const daysAgo = (startedAt: string, today: string) =>
  differenceInCalendarDays(fromYmd(today), parseISO(startedAt));

export type PlanHistory = {
  /** The best set ever, by estimated max */
  best: HistorySet | null;
  /** The latest workout's best set */
  now: HistorySet | null;
  /**
   * The best set from before the last 6 weeks, when it beats the estimate: a level held before,
   * which the plan climbs back to. Null when the user is at their best now.
   */
  oldBest: HistorySet | null;
  /** The best estimated max (total moved) of the last 6 weeks; null with no set in them */
  estimate: number | null;
  /** No set of 8 reps or fewer in the last 6 weeks: the estimate rests on high reps or nothing */
  thin: boolean;
  /** The bodyweight the estimate converts back with; null on a weighted exercise */
  bodyweightKg: number | null;
};

/**
 * The history box's values. `sets` are the exercise's work sets, oldest first, today's included.
 * `bodyweightKg` is today's (the workout's or the last weigh-in), else the latest set's.
 */
export const planHistory = (
  sets: ProgressSet[],
  ctx: Ctx,
  today: string,
  bodyweightKg: number | null
): PlanHistory => {
  const filled = fillBodyweight(sets);
  const rows = filled.flatMap(s => {
    const h = asHistory(s, ctx);
    return h ? [h] : [];
  });
  const lastWorkout = filled.at(-1)?.workoutId;
  const now = bestOf(
    filled.flatMap(s => {
      const h = s.workoutId === lastWorkout ? asHistory(s, ctx) : null;
      return h ? [h] : [];
    })
  );
  const recent = rows.filter(r => daysAgo(r.startedAt, today) < ESTIMATE_WEEKS * 7);
  const recentBest = bestOf(recent);
  const older = bestOf(rows.filter(r => daysAgo(r.startedAt, today) >= ESTIMATE_WEEKS * 7));
  const oldBest = older && (recentBest == null || older.score > recentBest.score) ? older : null;
  const bw =
    ctx.loadStyle === "external"
      ? null
      : (bodyweightKg ??
        [...filled].reverse().find(s => s.bodyweightKg != null)?.bodyweightKg ??
        null);
  return {
    best: bestOf(rows),
    now,
    oldBest,
    estimate: recentBest ? recentBest.score : null,
    thin: !recent.some(r => r.reps <= HEAVY_REPS),
    bodyweightKg: bw,
  };
};

/** "+30 kg × 6 · Mar" on a bodyweight move, "30 kg × 6 · Mar" on a weighted one */
export const historySetText = (h: HistorySet, loadStyle: LoadStyle, today: string) => {
  const kg = loadStyle === "external" ? `${kgText(h.kg)} kg` : `+${kgText(h.kg)} kg`;
  const when = parseISO(h.startedAt);
  const sameYear = format(when, "yyyy") === today.slice(0, 4);
  return `${kg} × ${h.reps} · ${format(when, sameYear ? "MMM" : "MMM yyyy")}`;
};

/** An estimated max as the box shows it: "+38 kg" on a bodyweight move (added kg), else "45 kg" */
export const estimateText = (h: PlanHistory, loadStyle: LoadStyle) => {
  if (h.estimate == null) return null;
  if (loadStyle === "external") return `${kgText(Math.round(h.estimate))} kg`;
  if (h.bodyweightKg == null) return null;
  const added = Math.round(h.estimate - h.bodyweightKg);
  return `${added < 0 ? "−" : "+"}${kgText(Math.abs(added))} kg`;
};

/** The kg (added kg on bodyweight) the estimate says can be done for `reps` reps to failure */
const kgForReps = (h: PlanHistory, reps: number) => {
  if (h.estimate == null) return null;
  const total = h.estimate / (1 + reps / 30);
  if (h.bodyweightKg == null) return total;
  return total - h.bodyweightKg;
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const floorTo = (kg: number, step: number) => round2(Math.floor(kg / step + 1e-9) * step);

/**
 * The start: what can be done for `targetMin` reps stopping 2–3 short, rounded down to the step,
 * never below today's working kg. Without an estimate, today's kg.
 */
export const historyStartKg = (
  h: PlanHistory,
  targetMin: number,
  stepKg: number,
  todayKg: number
) => {
  const kg = kgForReps(h, targetMin + RESERVE_REPS);
  return kg == null ? todayKg : Math.max(todayKg, floorTo(Math.max(0, kg), stepKg));
};

/**
 * The start is well below the old best kg (as loaded: added kg on bodyweight), so the climb back
 * goes a week a step: a load held before comes back faster than a new one is built
 */
export const isComeback = (h: PlanHistory, startKg: number) =>
  h.oldBest != null && h.oldBest.kg > 0 && startKg < COMEBACK_SHARE * h.oldBest.kg;

export type PlanPrefill = {
  form: PlanForm;
  /** Why each value is what it is, for the setup sheet's suggestion lines */
  reasons: Record<keyof PlanForm, string>;
};

/**
 * A new plan's four values from history. `todayKg` is today's working kg (offerStartKg), `opts`
 * what planDefaults takes. The target is the old best (oldBest) when it is a step or more above the start,
 * else two steps up; a comeback goes a week a step.
 */
export const planFromHistory = (
  h: PlanHistory,
  {
    todayKg,
    stepKg,
    targetMin,
    loadStyle,
    opts,
  }: {
    todayKg: number;
    stepKg: number;
    targetMin: number | null;
    loadStyle: LoadStyle;
    opts: Parameters<typeof planDefaults>[2];
  }
): PlanPrefill => {
  // The step can depend on the load (a share of it), so it is read at today's kg first
  const step = planDefaults(todayKg, stepKg, opts).stepKg;
  const start = historyStartKg(h, targetMin ?? HEAVY_REPS, step, todayKg);
  const base = planDefaults(start, stepKg, opts);
  const oldBest = h.oldBest?.kg ?? 0;
  const targetKg = oldBest > start ? round2(Math.max(oldBest, start + base.stepKg)) : base.targetKg;
  const comeback = isComeback(h, start);
  const kg = loadStyle === "external" ? `${kgText(oldBest)} kg` : `+${kgText(oldBest)} kg`;
  const when = h.oldBest && parseISO(h.oldBest.startedAt);
  const tendon = opts?.tendon ?? true;
  return {
    form: { ...base, targetKg, weeksPerStep: comeback ? 1 : base.weeksPerStep },
    reasons: {
      loadKg:
        start > todayKg
          ? "Your recent sets show you can handle this"
          : "What you lifted last workout",
      targetKg:
        oldBest > start && when
          ? `Back to your best from ${format(when, "MMM yyyy")}`
          : "A first goal, two steps above your start",
      stepKg: stepWhy(start, stepKg, opts),
      weeksPerStep: comeback
        ? `You've done ${kg} before, so it comes back faster`
        : tendon
          ? "Tendons get stronger slower than muscles"
          : "Time for each step to start feeling easy",
    },
  };
};

export type TestRow = { kg: number; reps: number };
export type TestPlan = { warmups: TestRow[]; test: TestRow };

/**
 * "Test today" when the estimate is shaky: two warm-ups of 3 at about 45% and 75% of the test kg,
 * then one set at the estimated 5-rep kg, done for as many clean reps as there are. Kg round down
 * to the step; a weighted warm-up at 0 kg is left out. Null without an estimate.
 */
export const testPlan = (h: PlanHistory, stepKg: number, todayKg: number): TestPlan | null => {
  const kg = kgForReps(h, TEST_REPS);
  if (kg == null) return null;
  const test = Math.max(todayKg, floorTo(Math.max(0, kg), stepKg));
  const external = h.bodyweightKg == null;
  const warmups = TEST_WARMUP_SHARES.map(p => ({
    kg: floorTo(p * test, stepKg),
    reps: TEST_WARMUP_REPS,
  })).filter(w => !external || w.kg > 0);
  return { warmups, test: { kg: test, reps: TEST_REPS } };
};

/**
 * "Test now" as planned rows on the card: the warm-ups for its warm-up box (none once any set is
 * logged: the user is warm, and the box would count logged warm-ups against them), and the test
 * set for the next open row. A warm-up on bodyweight at
 * 0 kg is bodyweight alone.
 */
export const testDrafts = (t: TestPlan, perSide: boolean, loggedSets: number) => {
  const row = (r: TestRow, warmup: boolean): SetDraft => ({
    warmup,
    segments: defaultSegments(perSide).map(s => ({
      ...s,
      reps: r.reps,
      loadKg: r.kg > 0 ? r.kg : null,
    })),
  });
  return {
    warmups: loggedSets > 0 ? [] : t.warmups.map(w => row(w, true)),
    test: row(t.test, false),
  };
};
