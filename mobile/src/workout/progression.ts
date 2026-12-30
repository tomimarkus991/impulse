import type { ExerciseKind, SelectExercise } from "../db/types";
import { MAX_TARGET } from "./formatTarget";
import { ghostSets, replaceLoad, withBands } from "./ghostValues";
import { bandAssist } from "./progress/assist";
import { laddersFor } from "./progressions";
import { parseSetBands } from "./setBands";
import { parseSetLoads } from "./setLoads";
import type { BandInfo } from "./progress/types";
import type { HistoryEntry, SegmentDraft, SetDraft } from "./types";

type Shape = "kg" | "band" | "none";
const shapeOf = (set: SetDraft | null): Shape => {
  const first = set?.segments[0];
  if (!first) return "none";
  const kg = (first.loadKg ?? 0) > 0;
  if (first.bands.length && !kg) return "band";
  if (kg && !first.bands.length) return "kg";
  return "none";
};

/**
 * The rows a workout starts from (spec 2.5): ghostSets with the routine's kg and bands, except that
 * a row where last time was further along (heavier kg, less band assistance) keeps last time's.
 * Only rows of the same kind compare. On a kg / band mismatch the routine's kind wins, as before.
 */
export const startingRows = (
  last: SetDraft[],
  plannedSets: number,
  loads: number | null | (number | null)[],
  blank: SetDraft | null,
  bands: string[][] | null,
  bandsById: Map<string, BandInfo>
): (SetDraft | null)[] => {
  const planned = ghostSets(last, plannedSets, loads, blank, bands);
  const lastOnly = ghostSets(last, plannedSets, null, blank, null);
  return planned.map((p, i) => {
    const l = lastOnly[i];
    if (!p || !l || shapeOf(p) !== shapeOf(l)) return p;
    if (shapeOf(p) === "kg")
      return (l.segments[0].loadKg ?? 0) > (p.segments[0].loadKg ?? 0) ? l : p;
    if (shapeOf(p) === "band") {
      const pa = bandAssist(p.segments[0].bands, bandsById) ?? Infinity;
      const la = bandAssist(l.segments[0].bands, bandsById) ?? Infinity;
      return la < pa ? l : p;
    }
    return p;
  });
};

/**
 * The goal's top that planned rows stop at: a reps or seconds range's max. Null without a range,
 * and for an open "8+" goal, which has no top.
 */
export const goalTop = (kind: ExerciseKind, min: number | null, max: number | null) =>
  (kind === "reps" || kind === "time") &&
  min != null &&
  max != null &&
  min < max &&
  max !== MAX_TARGET
    ? max
    : null;

/**
 * Rows with their reps (seconds for a hold) capped at the goal's top: last time's 15 plans 12 under
 * "Goal 8–12 reps", since 12 already reaches the goal. A row at or under the top stays as it is.
 */
export const capRows = (
  rows: (SetDraft | null)[],
  kind: ExerciseKind,
  targetMin: number | null,
  targetMax: number | null
): (SetDraft | null)[] => {
  const top = goalTop(kind, targetMin, targetMax);
  if (top == null) return rows;
  const key = kind === "time" ? "seconds" : "reps";
  const over = (s: SegmentDraft) => (s[key] ?? 0) > top;
  return rows.map(r =>
    r && r.segments.some(over)
      ? { ...r, segments: r.segments.map(s => (over(s) ? { ...s, [key]: top } : s)) }
      : r
  );
};

/** A work set's reps (or seconds for a hold): the best full segment, a per-side set's weaker side. */
export const reached = (set: Pick<SetDraft, "segments">, kind: ExerciseKind) => {
  const full = set.segments.filter(s => s.kind === "full");
  const value = (side: string) =>
    Math.max(
      0,
      ...full
        .filter(s => s.side === side || s.side === "both")
        .map(s => (kind === "time" ? s.seconds : s.reps) ?? 0)
    );
  return full.some(s => s.side !== "both")
    ? Math.min(value("left"), value("right"))
    : value("both");
};

export type BumpKind = "kg" | "band" | "time";
export type Bump = {
  /** Each way rows stepped up, in row order without repeats, for the bump line */
  kinds: BumpKind[];
  rows: (SetDraft | null)[];
  /** Per row, how it stepped up; null for a row left as it was */
  rowKinds: (BumpKind | null)[];
};

const round = (n: number) => Math.round(n * 100) / 100;

/** Last time's work sets all reached targetMax, with at least the planned count */
const allAtTop = (last: HistoryEntry, kind: ExerciseKind) => {
  const work = last.sets.filter(s => !s.warmup);
  return (
    last.targetMax != null &&
    work.length > 0 &&
    work.length >= (last.plannedSets ?? 0) &&
    work.every(s => reached(s, kind) >= last.targetMax!)
  );
};

/**
 * The step up before reps in reserve: when last time's every work set reached its targetMax, with
 * at least its planned count, the starting rows go one step on. Each row steps by its own kind: a
 * kg row gets heavier, a band row a lighter band, a hold with neither more seconds; a kg or band bump sets reps
 * (seconds for a hold) to targetMin; a kg or band row only when last time's set had that load too.
 * Null when no row can step up.
 */
const stepRows = ({
  last,
  rows,
  kind,
  targetMin,
  loadStepKg,
  timeStepSec,
  bands,
  timed,
}: {
  last: HistoryEntry | null;
  rows: (SetDraft | null)[];
  kind: ExerciseKind;
  targetMin: number | null;
  loadStepKg: number;
  timeStepSec: number;
  /** The user's bands that aren't archived */
  bands: BandInfo[];
  /** A timed warm-up row: its seconds are set by the timer, never bumped */
  timed?: boolean;
}): Bump | null => {
  if (timed || !last || (kind !== "reps" && kind !== "time") || !allAtTop(last, kind)) return null;
  const work = last.sets.filter(s => !s.warmup);

  /**
   * How a row steps up, or null when it can't. A kg or band row steps only when last time's set
   * had that load too: kg planned over last time's bodyweight sets (Use on add weight) is already
   * the step up, and another kg on top would double it.
   */
  const kindOf = (r: SetDraft | null, i: number): BumpKind | null => {
    if (!r) return null;
    const shape = shapeOf(r);
    if (shape !== "none" && shapeOf(work[Math.min(i, work.length - 1)]) !== shape) return null;
    if (shape === "kg") return "kg";
    // A band no longer owned (archived) has no known lighter step
    if (shape === "band")
      return r.segments[0].bands.every(b => bands.some(o => o.id === b.equipmentId))
        ? "band"
        : null;
    return kind === "time" ? "time" : null;
  };
  const rowKinds = rows.map(kindOf);
  const kinds = [...new Set(rowKinds.filter((k): k is BumpKind => k != null))];
  if (!kinds.length) return null;

  const byId = new Map(bands.map(b => [b.id, b]));
  const assistOf = (id: string) => bandAssist([{ equipmentId: id, wraps: 1 }], byId)!;
  const owned = [...bands].sort((a, b) => assistOf(a.id) - assistOf(b.id));
  const lighterBands = (ids: string[]): string[] => {
    if (ids.length > 1) {
      const weakest = [...ids].sort((a, b) => assistOf(a) - assistOf(b))[0];
      return ids.filter(id => id !== weakest);
    }
    // A rated band steps down among rated bands, an unrated one among unrated bands by strength
    const cur = byId.get(ids[0]);
    const next =
      cur?.assistKg != null
        ? owned.filter(b => b.assistKg != null && b.assistKg < cur.assistKg!).at(-1)
        : owned.filter(b => b.assistKg == null && assistOf(b.id) < assistOf(ids[0])).at(-1);
    return next ? [next.id] : [];
  };
  /** The starting work's segments: the first, and on a per-side set the other side's first too */
  const leads = (set: SetDraft): Set<number> => {
    const s0 = set.segments[0];
    const out = new Set([0]);
    if (s0.side !== "both") {
      const other = s0.side === "left" ? "right" : "left";
      const i = set.segments.findIndex(s => s.kind === "full" && s.side === other);
      if (i >= 0) out.add(i);
    }
    return out;
  };
  const onLeads = (set: SetDraft, f: (s: SegmentDraft) => SegmentDraft): SetDraft => {
    const lead = leads(set);
    return { ...set, segments: set.segments.map((s, i) => (lead.has(i) ? f(s) : s)) };
  };
  const withCount = (set: SetDraft): SetDraft =>
    targetMin == null
      ? set
      : onLeads(set, s => ({
          ...s,
          ...(kind === "time" ? { seconds: targetMin } : { reps: targetMin }),
        }));
  return {
    kinds,
    rowKinds,
    rows: rows.map((r, i) => {
      const k = rowKinds[i];
      // A row that can't step up stays as it is
      if (!r || !k) return r;
      const s0 = r.segments[0];
      if (k === "kg") return withCount(replaceLoad(r, round((s0.loadKg ?? 0) + loadStepKg)));
      if (k === "band")
        return withCount(withBands(r, lighterBands(s0.bands.map(b => b.equipmentId))));
      return onLeads(r, s => ({ ...s, seconds: (s.seconds ?? 0) + timeStepSec }));
    }),
  };
};

/**
 * Reps in reserve holds the load (roadmap 35): when last time reached the top on every work set
 * but some work set had nothing left (reserve 0), the number of the first such work set, from 1.
 * Null otherwise, or when the sets weren't answered.
 */
export const heldSet = (last: HistoryEntry | null, kind: ExerciseKind): number | null => {
  if (!last || (kind !== "reps" && kind !== "time") || !allAtTop(last, kind)) return null;
  const i = (last.reserves ?? []).findIndex(r => r === 0);
  return i >= 0 ? i + 1 : null;
};

/** The grey line where the bump line goes: "= Same as last time — set 3 had nothing left" */
export const heldReason = (set: number) => `= Same as last time — set ${set} had nothing left`;

type BumpInput = Parameters<typeof stepRows>[0];

/**
 * The bump (spec 2.5): stepRows, unless a work set had nothing left last time (heldSet,
 * roadmap 35): then the load holds and there is no bump.
 */
export const bumpRows = (input: BumpInput): Bump | null =>
  heldSet(input.last, input.kind) != null ? null : stepRows(input);

/**
 * The work set heldSet names when a 0 held back a bump that would have come; null when there was
 * no bump to hold (a plain bodyweight reps exercise has none), so the held line shows only then
 */
export const heldBump = (input: BumpInput): number | null => {
  const set = heldSet(input.last, input.kind);
  return set != null && stepRows(input) != null ? set : null;
};

/** The line under the exercise header: "▲ +2.5 kg — you hit 10, 10, 10 last time". */
export const bumpReason = (
  kinds: BumpKind[],
  lastWork: SetDraft[],
  exerciseKind: ExerciseKind,
  loadStepKg: number,
  timeStepSec: number
) => {
  const what = kinds
    .map(k =>
      k === "kg" ? `+${loadStepKg} kg` : k === "band" ? "Lighter band" : `+${timeStepSec} s`
    )
    .join(", ");
  const hits = lastWork.filter(s => !s.warmup).map(s => reached(s, exerciseKind));
  const list = exerciseKind === "time" ? `${hits.join(", ")} s` : hits.join(", ");
  return `▲ ${what} — you hit ${list} last time`;
};

type Laddered = Pick<SelectExercise, "id" | "archived" | "progressions">;

/**
 * What to move up to after 2 workouts in a row at the top of the range, or one clearly past it
 * (progression suggestions spec)
 */
export type StepSuggestion<T extends Laddered = Laddered> =
  | {
      /** The next harder step: one per ladder the exercise is on, shown as a choice */
      kind: "step";
      steps: T[];
      /** The top of the range every set reached, for "Every set hit 12 twice" */
      targetMax: number;
      /** The newest qualifying workout's startedAt, stored as stepSeenAt by Not yet */
      seenAt: string;
      /**
       * One workout was enough: clearly past the top ("Every set went past 12"), or today's at
       * the top ("Every set hit 12 today")
       */
      once?: OnceReason;
    }
  | { kind: "weight"; kg: number; targetMax: number; seenAt: string; once?: OnceReason };

/**
 * Why one workout was enough for a step suggestion: clearly past the top, 3+ left on every work
 * set at the top (roadmap 35), or today's at the top
 */
export type OnceReason = "past" | "easy" | "today";

/** What a routine row or a card plans: its kg (one for all, or per set) and its bands */
export type PlannedLoad = {
  loadKg: number | null;
  setLoadsKg: string | null;
  bands: string | null;
};

/** True when the plan already has kg or a band on some set: Use on add weight did this already */
export const plansLoad = ({ loadKg, setLoadsKg, bands }: PlannedLoad) =>
  (loadKg ?? 0) > 0 ||
  (parseSetLoads(setLoadsKg) ?? []).some(kg => kg != null) ||
  (parseSetBands(bands) ?? []).some(set => set.length > 0);

/** A set with no added kg and no band on any segment */
const plain = (set: SetDraft) => set.segments.every(s => !((s.loadKg ?? 0) > 0) && !s.bands.length);

/** How far past the top one workout's every set must go to count alone */
export const CLEAR_MARGIN = 2;

/** Today's sets of the exercise, for a suggestion while the workout is on */
export type TodayRun = {
  /** The workout's startedAt */
  startedAt: string;
  /** The logged sets so far (skipped ones left out) */
  sets: SetDraft[];
  targetMax: number | null;
  plannedSets: number;
  /** Each logged work set's reps in reserve (spec 33), in order; null where not answered */
  reserves?: (number | null)[];
};

/**
 * The progression suggestion for a plain bodyweight reps or hold exercise. The workouts that count
 * are today's (once it has work sets) and the finished app workouts of this routine where it has
 * work sets, newest first. A workout is at the top when every work set reached targetMax or more,
 * with at least the planned count, and no kg or band. The newest 2 must both be at the top, or the
 * newest alone with every work set at targetMax + 2 or more, or at the top with 3+ left on every
 * work set; a work set with nothing left (reserve 0) keeps a workout from being at the top. While today has work sets, today must
 * be at the top, and that alone is enough: a set under the top, or fewer sets than planned yet,
 * hides it. Then: the next
 * harder step on each of its ladders (archived steps skipped), else + the kg step for reps. A hold
 * with no harder step gets nothing (the bump's + seconds covers it). Not yet (`stepSeenAt`) hides
 * it until the counted workouts are all newer; `blocked` (the bump's guardrail block) hides it
 * too, and so does a plan that already has kg or a band (`planned`: Use was pressed, the history
 * just doesn't show it yet).
 */
export const stepSuggestion = <T extends Laddered>({
  exercise,
  all,
  history,
  presetId,
  loadStepKg,
  stepSeenAt,
  blocked,
  planned,
  today,
}: {
  exercise: T & { kind: ExerciseKind | string };
  /** Every exercise, for its ladders */
  all: T[];
  /** loadHistory's entries for the exercise, newest first */
  history: HistoryEntry[];
  /** The routine the workout started from; null for a free workout */
  presetId: number | null;
  /** The exercise's kg step; null for 1 kg */
  loadStepKg: number | null;
  /** template_item.stepSeenAt of the routine row */
  stepSeenAt: string | null;
  /** The bump's block: a guardrail fix with noBump not undone, or the light version */
  blocked: boolean;
  /** The routine row's or the card's planned kg and bands */
  planned: PlannedLoad;
  /** Today's sets while the workout is on; it counts once it has a work set */
  today?: TodayRun | null;
}): StepSuggestion<T> | null => {
  const kind = exercise.kind;
  if (blocked || plansLoad(planned) || presetId == null || (kind !== "reps" && kind !== "time"))
    return null;
  type Run = Pick<HistoryEntry, "startedAt" | "sets" | "targetMax" | "plannedSets" | "reserves">;
  const now: Run[] = today && today.sets.some(s => !s.warmup) ? [today] : [];
  // A skipped card has no work sets: it neither counts nor resets the run
  const past = history
    .filter(e => e.source === "app" && e.presetId === presetId)
    .filter(e => e.sets.some(s => !s.warmup))
    .filter(e => !now.length || e.startedAt < now[0].startedAt);
  const runs = [...now, ...past].slice(0, 2);
  /**
   * Every work set at the top plus `margin`, with at least the planned count, none loaded, and no
   * work set with nothing left: a 0 holds the load (roadmap 35)
   */
  const atTop = (e: Run, margin = 0) => {
    const work = e.sets.filter(s => !s.warmup);
    return (
      e.targetMax != null &&
      work.length >= (e.plannedSets ?? 0) &&
      work.every(s => plain(s) && reached(s, kind) >= e.targetMax! + margin) &&
      !(e.reserves ?? []).includes(0)
    );
  };
  /** At the top with 3+ left on every work set (roadmap 35): enough alone, like clearly past it */
  const easy = (e: Run) => {
    const work = e.sets.filter(s => !s.warmup);
    const answers = e.reserves ?? [];
    return atTop(e) && answers.length >= work.length && work.every((_, i) => answers[i] === 3);
  };
  if (!runs.length || (now.length && !atTop(now[0]))) return null;
  const counted =
    runs.length === 2 && runs.every(e => atTop(e))
      ? runs
      : // Today at the top counts alone: the set in front of you shows you're ready
        now.length || atTop(runs[0], CLEAR_MARGIN) || easy(runs[0])
        ? runs.slice(0, 1)
        : null;
  if (!counted) return null;
  if (stepSeenAt != null && !counted.every(e => e.startedAt > stepSeenAt)) return null;

  const targetMax = runs[0].targetMax!;
  const seenAt = runs[0].startedAt;
  const once: { once?: OnceReason } =
    counted.length === 2
      ? {}
      : { once: atTop(runs[0], CLEAR_MARGIN) ? "past" : easy(runs[0]) ? "easy" : "today" };
  const steps = laddersFor(exercise, all)
    .map(l => l.steps.slice(l.index + 1).find(e => !e.archived))
    .filter((e): e is T => e != null)
    .filter((e, i, list) => list.findIndex(o => o.id === e.id) === i);
  if (steps.length) return { kind: "step", steps, targetMax, seenAt, ...once };
  if (kind !== "reps") return null;
  return { kind: "weight", kg: loadStepKg ?? 1, targetMax, seenAt, ...once };
};
