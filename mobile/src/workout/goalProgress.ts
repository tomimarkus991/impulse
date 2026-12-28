/**
 * Goal progress (roadmap 29, spec 2026-12-28-goal-progress-design): the Goals card's rows and the
 * calendar's goal pills, from number goals and Plans. Pure, so every rule is tested here.
 */
import { addDays, addWeeks, differenceInCalendarDays, format, startOfDay } from "date-fns";
import { bestFor, countsForGoal, goalMet, goalTarget, goalValue } from "../achievements/goals";
import type { GoalSpec } from "../achievements/types";
import { weekStartOf } from "../utils/week";
import { fromYmd } from "./guardrails/history";
import { kgText, type PlanEventRow } from "./loadPlan";
import { bestSetEver } from "./planFromHistory";
import type { BandInfo, ProgressSet } from "./progress/types";

/** "Now" is the best of these last days, today included */
export const NOW_DAYS = 28;
/** A reached goal stays on the card this many days */
export const REACHED_DAYS = 7;

export type GoalInput =
  | { kind: "goal"; id: string; exerciseId: string; spec: GoalSpec; createdAt: string }
  | {
      kind: "plan";
      id: string;
      exerciseId: string;
      loadKg: number;
      targetKg: number;
      archivedAt: string | null;
      /** This plan's events (load_plan_event with its planId) */
      events: PlanEventRow[];
    };

/** What the card and the pills need of an exercise */
export type GoalExercise = { name: string; external: boolean };

export type GoalRow = {
  /** "goal-<id>" (the badge id, so the achievement page opens by it) or "plan-<id>" */
  key: string;
  kind: "goal" | "plan";
  goalId: string;
  exerciseId: string;
  name: string;
  target: string;
  /** Null: no set in the last NOW_DAYS days */
  now: string | null;
  /** The 4 Monday weeks ending with this one, oldest first: a set of the exercise that week */
  weeks: boolean[];
  /** Shown only when above now; the date as "5 Oct 2026" */
  best: { text: string; value: number; date: string } | null;
  nowValue: number | null;
  targetValue: number;
  /** nowValue / targetValue, 0–1 */
  fraction: number;
  /** "27 Dec 2026", or null when not reached */
  reachedAt: string | null;
  /** The same day as a Date, for the 7 day window */
  reachedOn: Date | null;
  /** For the pills: "+10 → +20 kg", "8 → 12", "20 → 30 s"; "→ 12" with no now */
  range: string;
};

const dateText = (d: Date) => format(d, "d MMM yyyy");
const kgAmount = (kg: number, external: boolean) => `${external ? "" : "+"}${kgText(kg)} kg`;

/** A value of the goal's metric in its words: "+15 kg × 5", "60 kg", "8 reps", "20 s, no band" */
export const amountText = (g: GoalSpec, v: number) => {
  switch (g.metric) {
    case "load": {
      const reps = g.minReps ?? 1;
      return `${kgAmount(v, g.external)}${reps > 1 ? ` × ${reps}` : ""}`;
    }
    case "reps":
      return `${v} reps`;
    case "hold":
      return `${v} s`;
    case "no_band":
      return g.time ? `${v} s, no band` : `${v} reps, no band`;
  }
};

/** The pill's short "now → target" */
const rangeText = (unit: "kg" | "reps" | "s", now: number | null, target: number, external: boolean) => {
  const num = (v: number) => (unit === "kg" ? `${external ? "" : "+"}${kgText(v)}` : `${v}`);
  const tail = unit === "kg" ? " kg" : unit === "s" ? " s" : "";
  return `${now == null ? "" : `${num(now)} `}→ ${num(target)}${tail}`;
};

const unitOf = (g: GoalSpec): "kg" | "reps" | "s" =>
  g.metric === "load" ? "kg" : g.metric === "hold" || (g.metric === "no_band" && g.time) ? "s" : "reps";

/** The first day of NOW_DAYS ending `day` */
const windowStart = (day: Date) => addDays(startOfDay(day), -(NOW_DAYS - 1));

const weeksTrained = (sets: ProgressSet[], now: Date) => {
  const thisWeek = weekStartOf(now);
  return [3, 2, 1, 0].map(back => {
    const from = addWeeks(thisWeek, -back).getTime();
    const to = addWeeks(thisWeek, -back + 1).getTime();
    return sets.some(s => {
      const t = Date.parse(s.startedAt);
      return t >= from && t < to;
    });
  });
};

/** The highest `value(set)` and the day of the first set that gave it */
const bestWithDate = (sets: ProgressSet[], value: (s: ProgressSet) => number | null) => {
  let best: { value: number; at: string } | null = null;
  for (const s of sets) {
    const v = value(s);
    if (v != null && (best == null || v > best.value)) best = { value: v, at: s.startedAt };
  }
  return best;
};

const goalRow = (
  input: Extract<GoalInput, { kind: "goal" }>,
  e: GoalExercise,
  own: ProgressSet[],
  bands: Map<string, BandInfo>,
  now: Date
): GoalRow => {
  const g = input.spec;
  const recent = own.filter(s => Date.parse(s.startedAt) >= windowStart(now).getTime());
  const nowValue = bestFor(g, recent, bands);
  const ever = bestWithDate(own, s => goalValue(g, s.segments, bands));
  const target = goalTarget(g);
  const reached = own.find(
    s => countsForGoal(s, input.createdAt) && goalMet(g, goalValue(g, s.segments, bands))
  );
  return {
    key: `goal-${input.id}`,
    kind: "goal",
    goalId: input.id,
    exerciseId: input.exerciseId,
    name: e.name,
    target: amountText(g, target),
    now: nowValue == null ? null : amountText(g, nowValue),
    weeks: weeksTrained(own, now),
    best:
      ever && (nowValue == null || ever.value > nowValue)
        ? { text: amountText(g, ever.value), value: ever.value, date: dateText(new Date(ever.at)) }
        : null,
    nowValue,
    targetValue: target,
    fraction: nowValue == null || target <= 0 ? 0 : Math.min(1, nowValue / target),
    reachedAt: reached ? dateText(new Date(reached.completedAt ?? reached.startedAt)) : null,
    reachedOn: reached ? new Date(reached.completedAt ?? reached.startedAt) : null,
    range: rangeText(unitOf(g), nowValue, target, g.external),
  };
};

const planRow = (
  input: Extract<GoalInput, { kind: "plan" }>,
  e: GoalExercise,
  own: ProgressSet[],
  bands: Map<string, BandInfo>,
  now: Date
): GoalRow => {
  // The Plan sheet's best ever (by estimated max), so both screens show one number: +25 × 6 beats +30 × 1
  const ever = bestSetEver(own, { loadStyle: e.external ? "external" : "bodyweight", bands });
  const reached = input.events.find(ev => ev.kind === "reached");
  return {
    key: `plan-${input.id}`,
    kind: "plan",
    goalId: input.id,
    exerciseId: input.exerciseId,
    name: e.name,
    target: kgAmount(input.targetKg, e.external),
    now: kgAmount(input.loadKg, e.external),
    weeks: weeksTrained(own, now),
    best:
      ever && ever.kg > input.loadKg
        ? {
            text: `${kgAmount(ever.kg, e.external)}${ever.reps > 1 ? ` × ${ever.reps}` : ""}`,
            value: ever.kg,
            date: dateText(new Date(ever.startedAt)),
          }
        : null,
    nowValue: input.loadKg,
    targetValue: input.targetKg,
    fraction: input.targetKg <= 0 ? 0 : Math.min(1, input.loadKg / input.targetKg),
    reachedAt: reached ? dateText(fromYmd(reached.date)) : null,
    reachedOn: reached ? fromYmd(reached.date) : null,
    range: rangeText("kg", input.loadKg, input.targetKg, e.external),
  };
};

/**
 * The Goals card's rows. A goal or active plan always shows; a reached one only for REACHED_DAYS
 * days; an archived plan that didn't reach its target not at all. Reached first, then the
 * closest to done, then by name.
 */
export const goalRows = (
  inputs: GoalInput[],
  exercises: Map<string, GoalExercise>,
  sets: ProgressSet[],
  bands: Map<string, BandInfo>,
  now: Date
): GoalRow[] => {
  // Only exercises with a goal or plan: the Progress tab passes every set
  const wanted = new Set(inputs.map(i => i.exerciseId));
  const byExercise = new Map<string, ProgressSet[]>();
  for (const s of sets) {
    if (!wanted.has(s.exerciseId)) continue;
    const list = byExercise.get(s.exerciseId);
    if (list) list.push(s);
    else byExercise.set(s.exerciseId, [s]);
  }
  const rows = inputs.flatMap(input => {
    const e = exercises.get(input.exerciseId);
    if (!e) return [];
    const own = byExercise.get(input.exerciseId) ?? [];
    if (input.kind === "plan") {
      const row = planRow(input, e, own, bands, now);
      if (input.archivedAt != null && row.reachedAt == null) return [];
      return [row];
    }
    return [goalRow(input, e, own, bands, now)];
  });
  return rows
    .filter(r => r.reachedOn == null || differenceInCalendarDays(now, r.reachedOn) < REACHED_DAYS)
    .sort(
      (a, b) =>
        Number(b.reachedAt != null) - Number(a.reachedAt != null) ||
        b.fraction - a.fraction ||
        a.name.localeCompare(b.name)
    );
};

/** `name` shrinks with an ellipsis, `value` always shows: "Wall HSPU" + "8 → 12" */
export type GoalPill = { kind: "next" | "gain"; name: string; value: string; more: number };

/** A finished workout, for placing gains on calendar sessions */
export type GoalWorkout = { id: string; startedAt: string; finishedAt: string | null };

/**
 * A coming session's pill: of the rows not reached whose exercise the routine has, the one closest
 * to done, "Lift 8 → 10 kg", and how many more there are.
 */
export const comingPill = (rows: GoalRow[], exerciseIds: Set<string>): GoalPill | null => {
  const open = rows
    .filter(r => r.reachedAt == null && exerciseIds.has(r.exerciseId))
    .sort((a, b) => b.fraction - a.fraction || a.name.localeCompare(b.name));
  if (!open.length) return null;
  return { kind: "next", name: open[0].name, value: open[0].range, more: open.length - 1 };
};

type Gain = { workoutId: string; name: string; value: string; size: number };

const goalGains = (
  input: Extract<GoalInput, { kind: "goal" }>,
  e: GoalExercise,
  own: ProgressSet[],
  bands: Map<string, BandInfo>
): Gain[] => {
  const g = input.spec;
  const target = goalTarget(g);
  // Per set, like the badge: a goal made mid-workout counts that workout's later sets
  const byWorkout = new Map<string, ProgressSet[]>();
  for (const s of own) {
    if (!countsForGoal(s, input.createdAt)) continue;
    const list = byWorkout.get(s.workoutId);
    if (list) list.push(s);
    else byWorkout.set(s.workoutId, [s]);
  }
  return [...byWorkout].flatMap(([workoutId, ws]) => {
    const v = bestFor(g, ws, bands);
    if (v == null) return [];
    // The 28 days before the workout's day
    const day = startOfDay(new Date(ws[0].startedAt));
    const from = windowStart(addDays(day, -1)).getTime();
    const before = own.filter(s => {
      const t = Date.parse(s.startedAt);
      return t >= from && t < day.getTime();
    });
    const prior = bestFor(g, before, bands);
    if (prior != null && v <= prior) return [];
    const value = `${prior == null ? "first " : ""}${amountText(g, v)}`;
    return [{ workoutId, name: e.name, value, size: target > 0 ? (v - (prior ?? 0)) / target : 0 }];
  });
};

const planGains = (
  input: Extract<GoalInput, { kind: "plan" }>,
  e: GoalExercise,
  own: ProgressSet[],
  workouts: GoalWorkout[]
): Gain[] => {
  // The load before each step: the last started, restarted or stepped kg before it
  let previousKg = 0;
  // A step that meets the target writes "stepped" and "reached" on the same day: one gain a day
  const seen = new Set<string>();
  return [...input.events].sort((a, b) => a.date.localeCompare(b.date)).flatMap(ev => {
    const before = previousKg;
    if (ev.loadKg != null && ["started", "restarted", "stepped", "reached"].includes(ev.kind))
      previousKg = ev.loadKg;
    if ((ev.kind !== "stepped" && ev.kind !== "reached") || ev.loadKg == null) return [];
    if (seen.has(ev.date)) return [];
    seen.add(ev.date);
    const sameDay = workouts.filter(w => format(new Date(w.startedAt), "yyyy-MM-dd") === ev.date);
    const withExercise = sameDay.find(w => own.some(s => s.workoutId === w.id));
    const last = [...sameDay].sort((a, b) =>
      (a.finishedAt ?? a.startedAt).localeCompare(b.finishedAt ?? b.startedAt)
    ).at(-1);
    const w = withExercise ?? last;
    if (!w) return [];
    const size = input.targetKg > 0 ? (ev.loadKg - before) / input.targetKg : 0;
    return [{ workoutId: w.id, name: e.name, value: kgAmount(ev.loadKg, e.external), size }];
  });
};

/**
 * Done sessions' pills by workout id: each workout that beat a goal's 28 day best from before it
 * (or logged its first value), or where a plan stepped up. With several, the biggest gain as a
 * share of its target, and how many more.
 */
export const gainPills = (
  inputs: GoalInput[],
  exercises: Map<string, GoalExercise>,
  sets: ProgressSet[],
  workouts: GoalWorkout[],
  bands: Map<string, BandInfo>
): Map<string, GoalPill> => {
  const gains = inputs.flatMap(input => {
    const e = exercises.get(input.exerciseId);
    if (!e) return [];
    const own = sets.filter(s => s.exerciseId === input.exerciseId);
    return input.kind === "goal" ? goalGains(input, e, own, bands) : planGains(input, e, own, workouts);
  });
  const byWorkout = new Map<string, Gain[]>();
  for (const g of gains) byWorkout.set(g.workoutId, [...(byWorkout.get(g.workoutId) ?? []), g]);
  return new Map(
    [...byWorkout].map(([id, gs]) => {
      const top = [...gs].sort((a, b) => b.size - a.size)[0];
      return [id, { kind: "gain" as const, name: top.name, value: top.value, more: gs.length - 1 }];
    })
  );
};
