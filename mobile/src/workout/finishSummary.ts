import type { ExerciseKind, LoadStyle, Section } from "../db/types";
import { formatLoad } from "./formatSet";
import { parseSetTags } from "./setTags";
import { shortSet } from "./sessionFlow";
import { sortLayout, type LayoutItem } from "./templateLayout";
import type { SegmentDraft, SetDraft } from "./types";

/** How today's best work set compares with last time's best. */
export type VsLast = { type: "first" } | { type: "same" } | { type: "up" | "down"; label: string };

type Best = { load: number; amount: number };

/** The heaviest added or held load in a set (bands don't count). */
const setLoad = (set: SetDraft) => Math.max(0, ...set.segments.map(s => s.loadKg ?? 0));

/**
 * Reps (seconds for timed kinds, metres for distance) of a set's full blocks; a per-side set counts
 * its weaker side.
 * Partials and negatives only count when the set has no full block.
 */
const setAmount = (set: SetDraft, kind: ExerciseKind) => {
  const full = set.segments.filter(s => s.kind === "full");
  const counted = full.length ? full : set.segments;
  const bySide = new Map<string, number>();
  for (const s of counted) {
    const n =
      kind === "reps" ? (s.reps ?? 0) : kind === "distance" ? (s.distanceM ?? 0) : (s.seconds ?? 0);
    bySide.set(s.side, (bySide.get(s.side) ?? 0) + n);
  }
  return bySide.size ? Math.min(...bySide.values()) : 0;
};

/** The best work set: heaviest first, then the most reps (or time). Null without work sets. */
export const bestSet = (sets: SetDraft[], kind: ExerciseKind): Best | null =>
  sets
    .filter(s => !s.warmup)
    .map(s => ({ load: setLoad(s), amount: setAmount(s, kind) }))
    .reduce<Best | null>(
      (best, s) =>
        !best || s.load > best.load || (s.load === best.load && s.amount > best.amount) ? s : best,
      null
    );

const round1 = (n: number) => Math.round(n * 10) / 10;
const signed = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n)}`;

const amountLabel = (diff: number, kind: ExerciseKind) => {
  if (kind === "reps") return `${signed(diff)} ${Math.abs(diff) === 1 ? "rep" : "reps"}`;
  if (kind === "time") return `${signed(diff)} s`;
  if (kind === "distance") return `${signed(Math.round(diff / 10) / 100)} km`;
  return `${signed(Math.round(diff / 60))} min`;
};

/**
 * Today against last time: a load change of the best work set wins; otherwise the reps (or time)
 * gained on every work set, set 1 against last time's set 1 and so on. A set with no partner last
 * time (or today) counts for neither. Null when today has no work sets.
 */
export const vsLastTime = (
  today: SetDraft[],
  last: SetDraft[] | null | undefined,
  kind: ExerciseKind
): VsLast | null => {
  const now = bestSet(today, kind);
  if (!now) return null;
  const before = last ? bestSet(last, kind) : null;
  if (!before) return { type: "first" };

  const loadDiff = round1(now.load - before.load);
  if (loadDiff !== 0)
    return { type: loadDiff > 0 ? "up" : "down", label: `${signed(loadDiff)} kg` };
  const work = (sets: SetDraft[]) => sets.filter(s => !s.warmup);
  const lastWork = work(last!);
  const amountDiff = work(today)
    .slice(0, lastWork.length)
    .reduce((sum, s, i) => sum + setAmount(s, kind) - setAmount(lastWork[i], kind), 0);
  // Durations are shown in whole minutes, so a few seconds either way is the same
  if (amountDiff === 0 || (kind === "duration" && Math.round(amountDiff / 60) === 0)) {
    return { type: "same" };
  }
  return { type: amountDiff > 0 ? "up" : "down", label: amountLabel(amountDiff, kind) };
};

/** The work sets in one line: "8 · 8 · 7 @ +14 kg", or without "@" when the load varies or is none. */
export const setsLine = (
  sets: SetDraft[],
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  const work = sets.filter(s => !s.warmup);
  const values = work.map(s => shortSet(s.segments, kind)).join(" · ");
  const loads = work.map(s => {
    const first: Pick<SegmentDraft, "loadKg" | "bands"> = s.segments[0] ?? {
      loadKg: null,
      bands: [],
    };
    const sameInSet = s.segments.every(
      g => g.loadKg === first.loadKg && JSON.stringify(g.bands) === JSON.stringify(first.bands)
    );
    return sameInSet ? formatLoad(first, loadStyle, bandNames) : null;
  });
  const shared = loads[0];
  const empty = shared === "Bodyweight" || shared === "No weight";
  return shared && !empty && loads.every(l => l === shared) ? `${values} @ ${shared}` : values;
};

/** Reps × total load over work sets of rep exercises (bodyweight included); seconds don't count. */
export const workoutVolumeKg = (
  exercises: {
    kind: ExerciseKind;
    sets: { warmup: boolean; segments: { reps: number | null; totalKg: number | null }[] }[];
  }[]
) =>
  exercises
    .filter(e => e.kind === "reps")
    .flatMap(e => e.sets.filter(s => !s.warmup))
    .flatMap(s => s.segments)
    .reduce((sum, g) => sum + (g.reps ?? 0) * (g.totalKg ?? 0), 0);

/** "850 kg" below a tonne, then "3.2 tons" ("t" alone wasn't clear). */
export const formatVolume = (kg: number) => {
  if (kg < 1000) return `${Math.round(kg)} kg`;
  const t = round1(kg / 1000);
  return `${t} ${t === 1 ? "ton" : "tons"}`;
};

/** Work sets tagged Easy (warm-ups and skipped sets don't count), for "Getting easier". */
export const easySetCount = (sets: { warmup: boolean; skipped: boolean; tags: string }[]) =>
  sets.filter(s => !s.warmup && !s.skipped && parseSetTags(s.tags).tags.includes("easy")).length;

const FINISH_SECTIONS: Section[] = ["warmup", "main", "accessory"];

/** The sections "vs last time" starts open; warm-up starts folded to its exercise names. */
export const FINISH_OPEN_SECTIONS: ReadonlySet<Section> = new Set(["main", "accessory"]);

/** "vs last time" by section, warm-up first, each in workout order; empty sections left out. */
export const finishSections = <T extends LayoutItem>(exercises: T[]) =>
  FINISH_SECTIONS.map(section => ({
    section,
    list: sortLayout(exercises).filter(e => e.section === section),
  })).filter(g => g.list.length > 0);

/** A row opens its exercise's progress: main and accessory, not a warm-up or a skipped one. */
export const opensProgress = (section: string, skipped: boolean) =>
  !skipped && section !== "warmup";
