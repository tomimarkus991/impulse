import { addWeeks, differenceInCalendarDays, startOfWeek } from "date-fns";
import type { Outcome } from "../progress/chart";
import type { ProgressSet } from "../progress/types";
import { regionOf } from "./regions";
import type { PainRow } from "./types";

export const DAY = 86_400_000;
export const monday = (d: Date) => startOfWeek(d, { weekStartsOn: 1 });
export const daysBetween = (a: Date, b: Date) => differenceInCalendarDays(b, a);

export type TrainingWorkout = {
  id: string;
  startedAt: string;
  sets: number;
  readiness: number | null;
  rpe: number | null;
};

/** Finished workouts with a working set, not log results (spec 2: a training workout), oldest first */
export const trainingWorkouts = (sets: ProgressSet[]): TrainingWorkout[] => {
  const byId = new Map<string, TrainingWorkout>();
  for (const s of sets) {
    if (s.source === "log") continue;
    const w = byId.get(s.workoutId) ?? {
      id: s.workoutId,
      startedAt: s.startedAt,
      sets: 0,
      readiness: s.readiness ?? null,
      rpe: s.rpe ?? null,
    };
    w.sets++;
    byId.set(s.workoutId, w);
  }
  return [...byId.values()].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
};

/** Working sets (no log results) per Monday week from `from`'s week up to, not including, `to`'s week */
export const weekTotals = (sets: ProgressSet[], from: Date, to: Date) => {
  const out: { weekStart: Date; count: number }[] = [];
  const byStart = new Map<number, { weekStart: Date; count: number }>();
  // addWeeks keeps local Mondays across a daylight-saving change
  for (let d = monday(from); d < monday(to); d = addWeeks(d, 1)) {
    const w = { weekStart: d, count: 0 };
    out.push(w);
    byStart.set(d.getTime(), w);
  }
  for (const s of sets) {
    if (s.source === "log") continue;
    const w = byStart.get(monday(new Date(s.startedAt)).getTime());
    if (w) w.count++;
  }
  return out;
};

export const spotKey = (s: Pick<PainRow, "kind" | "part" | "side">) =>
  `${s.kind}:${s.part}:${s.side ?? "none"}`;

export type PainSpotKey = Pick<PainRow, "kind" | "part" | "side">;

export type PainSession = {
  spot: PainSpotKey;
  date: string;
  score: number;
  workoutId: string | null;
  exerciseIds: string[];
};

/**
 * Per region (regionOf: left, right and no side together, a muscle with its joint): its pain
 * sessions (one per workout, or per day without one), oldest first; pain reason only. A session's
 * spot is its first row's. Sessions on the same day keep the order their first row has in the
 * input (the loader's date order): the Map keeps insertion order and the sort is stable.
 */
export const painSessions = (rows: PainRow[]) => {
  const bySpot = new Map<string, Map<string, PainSession>>();
  for (const r of rows) {
    if (r.reason != null && r.reason !== "pain") continue;
    const spot = regionOf(r);
    const sessions = bySpot.get(spot) ?? new Map<string, PainSession>();
    const k = r.workoutId ?? `day:${r.date}`;
    const s = sessions.get(k) ?? {
      spot: { kind: r.kind, part: r.part, side: r.side },
      date: r.date,
      score: 0,
      workoutId: r.workoutId,
      exerciseIds: [],
    };
    s.score = Math.max(s.score, r.score);
    if (r.date < s.date) s.date = r.date;
    for (const id of [r.exerciseId, r.stepExerciseId])
      if (id && !s.exerciseIds.includes(id)) s.exerciseIds.push(id);
    sessions.set(k, s);
    bySpot.set(spot, sessions);
  }
  return new Map(
    [...bySpot].map(([spot, m]) => [
      spot,
      [...m.values()].sort((a, b) => a.date.localeCompare(b.date)),
    ])
  );
};

/** yyyy-MM-dd of a local date */
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Local noon of a yyyy-MM-dd */
export const fromYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};

export const isIll = (o: Outcome) => o.status === "sick" || o.status === "injured";

/** The first sick or injured day (a long injury counts on every day to its finishedAt) in [from, to], ms */
export const illIn = (outcomes: Outcome[], from: number, to: number) =>
  outcomes
    .filter(
      o =>
        isIll(o) && Date.parse(o.startedAt) <= to && Date.parse(o.finishedAt ?? o.startedAt) >= from
    )
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0];

/** Causes of a body log that make its pain an injury */
const INJURY_CAUSES = new Set(["lifting", "sport"]);

/**
 * Each pain body log still there whose cause is lifting or sport, as an injured day on its date
 * (not to its end: the ramp-up then asks once, at the first workout after it). A log dated today
 * counts from now at the latest.
 */
export const logInjuries = (pain: PainRow[], now: Date): Outcome[] =>
  pain
    .filter(
      r =>
        r.ongoing &&
        !r.gone &&
        (r.reason == null || r.reason === "pain") &&
        INJURY_CAUSES.has(r.cause ?? "") &&
        r.date <= ymd(now)
    )
    .map(r => ({
      startedAt: new Date(Math.min(fromYmd(r.date).getTime(), now.getTime())).toISOString(),
      status: "injured" as const,
      note: null,
      finishedAt: null,
    }));

/** Whether a sick or injured day falls in [from, to], ms */
export const illBetween = (outcomes: Outcome[], from: number, to: number) =>
  illIn(outcomes, from, to) != null;
