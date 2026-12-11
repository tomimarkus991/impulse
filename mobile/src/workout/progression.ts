import type { ExerciseKind } from "../db/types";
import { ghostSets, replaceLoad, withBands } from "./ghostValues";
import { bandAssist } from "./progress/assist";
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

/** A work set's reps (or seconds for a hold): the best full segment, a per-side set's weaker side. */
const reached = (set: SetDraft, kind: ExerciseKind) => {
  const full = set.segments.filter(s => s.kind === "full");
  const value = (side: string) =>
    Math.max(0, ...full.filter(s => s.side === side || s.side === "both").map(s => (kind === "time" ? s.seconds : s.reps) ?? 0));
  return full.some(s => s.side !== "both") ? Math.min(value("left"), value("right")) : value("both");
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

/**
 * The bump (spec 2.5): when last time's every work set reached its targetMax, with at least its
 * planned count, the starting rows go one step on. Each row steps by its own kind: a kg row gets
 * heavier, a band row a lighter band, a hold with neither more seconds; a kg or band bump sets reps
 * (seconds for a hold) to targetMin. Null when no row can step up.
 */
export const bumpRows = ({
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
  if (timed || !last || last.targetMax == null) return null;
  if (kind !== "reps" && kind !== "time") return null;
  const work = last.sets.filter(s => !s.warmup);
  if (!work.length || work.length < (last.plannedSets ?? 0)) return null;
  if (!work.every(s => reached(s, kind) >= last.targetMax!)) return null;

  /** How a row steps up, or null when it can't */
  const kindOf = (r: SetDraft | null): BumpKind | null => {
    if (!r) return null;
    const shape = shapeOf(r);
    if (shape === "kg") return "kg";
    // A band no longer owned (archived) has no known lighter step
    if (shape === "band") return r.segments[0].bands.every(b => bands.some(o => o.id === b.equipmentId)) ? "band" : null;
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
    targetMin == null ? set : onLeads(set, s => ({ ...s, ...(kind === "time" ? { seconds: targetMin } : { reps: targetMin }) }));
  return {
    kinds,
    rowKinds,
    rows: rows.map((r, i) => {
      const k = rowKinds[i];
      // A row that can't step up stays as it is
      if (!r || !k) return r;
      const s0 = r.segments[0];
      if (k === "kg") return withCount(replaceLoad(r, round((s0.loadKg ?? 0) + loadStepKg)));
      if (k === "band") return withCount(withBands(r, lighterBands(s0.bands.map(b => b.equipmentId))));
      return onLeads(r, s => ({ ...s, seconds: (s.seconds ?? 0) + timeStepSec }));
    }),
  };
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
    .map(k => (k === "kg" ? `+${loadStepKg} kg` : k === "band" ? "Lighter band" : `+${timeStepSec} s`))
    .join(", ");
  const hits = lastWork.filter(s => !s.warmup).map(s => reached(s, exerciseKind));
  const list = exerciseKind === "time" ? `${hits.join(", ")} s` : hits.join(", ");
  return `▲ ${what} — you hit ${list} last time`;
};
