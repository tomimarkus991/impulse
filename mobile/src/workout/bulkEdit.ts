import type { ExerciseKind } from "../db/types";
import { MAX_TARGET } from "./formatTarget";
import { REST_WHEEL } from "./restInput";
import { bandsFor } from "./setBands";
import { parseSetLoads, setLoadsChanges } from "./setLoads";
import { stepTargets, type TargetField, type Targets } from "./targetStep";

/**
 * Editing several routine items at once. Each field starts at the value every selected item
 * shares, or MIXED; only the fields you touch are written, so the rest stays as each item has it.
 */

export const MIXED = "mixed" as const;
export type Mixed = typeof MIXED;
export type Maybe<T> = T | Mixed;

/** The fields of a routine item that bulk editing reads or writes. */
export type BulkItem = {
  section: string;
  sets: number;
  targetMin: number | null;
  targetMax: number | null;
  restSec: number | null;
  loadKg: number | null;
  setLoadsKg: string | null;
  /** Each set's planned band ids (see setBands); a set with a band and no kg keeps no kg */
  bands: string | null;
};

/** What the user touched; a missing key is left alone. */
export type BulkFields = Partial<{
  sets: number;
  targetMin: number | null;
  targetMax: number | null;
  restSec: number | null;
  /** Added to every kg, e.g. -2.5 */
  kgDelta: number;
}>;

export type BulkChanges = Partial<
  Pick<BulkItem, "sets" | "targetMin" | "targetMax" | "restSec" | "loadKg" | "setLoadsKg">
>;

/** The one value every item has, or MIXED. */
export const shared = <T>(values: T[]): Maybe<T> =>
  values.every(v => v === values[0]) ? values[0] : MIXED;

/** The smallest value, ignoring empties; null when all are empty. */
const smallest = (values: (number | null)[]) => {
  const set = values.filter((v): v is number => v != null);
  return set.length ? Math.min(...set) : null;
};

/**
 * The unit of the target fields when every item has the same kind, or null when the kinds differ
 * or one is a distance (typed km): then the targets can't be edited together.
 */
export const targetUnit = (kinds: ExerciseKind[]): string | null => {
  const kind = shared(kinds);
  if (kind === MIXED || kind === "distance" || kind == null) return null;
  return kind === "reps" ? "reps" : kind === "time" ? "seconds" : "minutes";
};

export type BulkTargets = {
  sets: Maybe<number>;
  min: Maybe<number | null>;
  max: Maybe<number | null>;
};

/**
 * One − / + step on the sheet's sets or a bound. A Mixed field steps from the smallest selected
 * value, and only the stepped field becomes touched. The other bound is never pushed along: that
 * would write it to every item, so each item's own bounds are put in order when they are applied.
 */
export const stepBulkTargets = (
  shown: BulkTargets,
  touched: Set<TargetField>,
  values: { sets: number[]; min: (number | null)[]; max: (number | null)[] },
  field: TargetField,
  dir: 1 | -1,
  step: number
): { shown: BulkTargets; touched: Set<TargetField> } => {
  const resolved: Targets = {
    sets: shown.sets === MIXED ? (smallest(values.sets) ?? 1) : shown.sets,
    min: shown.min === MIXED ? smallest(values.min) : shown.min,
    max: shown.max === MIXED ? smallest(values.max) : shown.max,
  };
  const next = stepTargets(resolved, field, dir, step);
  return { shown: { ...shown, [field]: next[field] }, touched: new Set(touched).add(field) };
};

export const REST_STEP = 15;
const REST_MAX = REST_WHEEL.maxMinutes * 60 + REST_WHEEL.maxSeconds;

/** One − / + step on the sheet's rest: 15 s, empty (no rest) below 15 s; Mixed steps from the smallest. */
export const stepBulkRest = (
  shown: Maybe<number | null>,
  values: (number | null)[],
  dir: 1 | -1
): number | null => {
  const from = shown === MIXED ? smallest(values) : shown;
  const n = (from ?? 0) + dir * REST_STEP;
  return n < REST_STEP ? null : Math.min(REST_MAX, n);
};

const roundKg = (kg: number) => Math.round(kg * 100) / 100;

type KgItem = Pick<BulkItem, "sets" | "loadKg" | "setLoadsKg" | "bands">;

/** Each set's kg as stored; extra sets repeat the last. An empty set stays empty (loadsFor would fill it). */
const storedKg = (item: KgItem): (number | null)[] => {
  const list = parseSetLoads(item.setLoadsKg) ?? [item.loadKg];
  return Array.from({ length: Math.max(0, item.sets) }, (_, i) =>
    i < list.length ? list[i] : (list.at(-1) ?? null)
  );
};

/**
 * Each set's kg before the shift, or "band" for a set that has a band and no kg: a band and kg
 * don't mix, so that set is left alone. An empty kg counts as 0, so a shift can give kg.
 */
const kgSets = (item: KgItem): (number | "band")[] => {
  const bands = bandsFor(item.bands, item.sets);
  return storedKg(item).map((kg, i) => (kg == null && bands?.[i]?.length ? "band" : (kg ?? 0)));
};

/**
 * Every kg of the item moved by `delta`, set by set; an empty kg starts from 0. 0 or less empties
 * a kg; `max` caps it. Null when nothing changes (only band sets, a 0 shift, or all at a limit).
 */
export const shiftKg = (
  item: KgItem,
  delta: number,
  max: number
): Pick<BulkChanges, "loadKg" | "setLoadsKg"> | null => {
  if (!delta) return null;
  const before = storedKg(item);
  const after = kgSets(item).map((kg, i) => {
    if (kg === "band") return before[i];
    const n = roundKg(Math.min(max, kg + delta));
    return n <= 0 ? null : n;
  });
  if (after.every((kg, i) => kg === before[i])) return null;
  return setLoadsChanges(after);
};

/**
 * The sets (1-based) a kg increase stops short on, held at `max`; empty for none. Shown so a set
 * that doesn't move isn't a surprise.
 */
export const cappedSets = (item: KgItem, delta: number, max: number): number[] =>
  delta > 0
    ? kgSets(item).flatMap((kg, i) => (kg !== "band" && kg + delta > max ? [i + 1] : []))
    : [];

/** "Wall HSPU set 1 stops at the 60 kg max"; the whole exercise when every set does. */
export const capNote = (name: string, sets: number[], setCount: number, max: number) => {
  const which =
    sets.length === setCount
      ? ""
      : ` ${sets.length === 1 ? "set" : "sets"} ${
          sets.length === 1 ? sets[0] : `${sets.slice(0, -1).join(", ")} and ${sets.at(-1)}`
        }`;
  const verb = sets.length > 1 && which ? "stop" : "stops";
  return `${name}${which} ${verb} at the ${max} kg max`;
};

/** Whether a kg shift can change the item: not a distance, and a set without only a band. */
export const takesKgShift = (item: KgItem, kind: ExerciseKind) =>
  kind !== "distance" && kgSets(item).some(kg => kg !== "band");

/** Keeps min at or under max after one of them is written; a MAX top never moves. */
const orderBounds = (item: BulkItem, changes: BulkChanges): BulkChanges => {
  const min = "targetMin" in changes ? changes.targetMin! : item.targetMin;
  const max = "targetMax" in changes ? changes.targetMax! : item.targetMax;
  if (min == null || max == null || max === MAX_TARGET || min <= max) return changes;
  return "targetMin" in changes && !("targetMax" in changes)
    ? { ...changes, targetMax: min }
    : { ...changes, targetMin: max };
};

/** Whether an item has a rest timer: a warm-up and a run (distance) don't. */
export const takesRest = (section: string, kind: ExerciseKind) =>
  section !== "warmup" && kind !== "distance";

/**
 * The columns to write to one item for the touched fields. Targets skip a distance (typed km),
 * rest skips a warm-up and a run (no rest timer), and the kg shift skips a distance and an item without kg.
 */
export const bulkPatch = (
  item: BulkItem,
  kind: ExerciseKind,
  fields: BulkFields,
  kgMax: number = Infinity
): BulkChanges => {
  let out: BulkChanges = {};
  if ("sets" in fields) out.sets = fields.sets;
  if (kind !== "distance") {
    if ("targetMin" in fields) out.targetMin = fields.targetMin;
    if ("targetMax" in fields) out.targetMax = fields.targetMax;
    out = orderBounds(item, out);
    if (fields.kgDelta) Object.assign(out, shiftKg(item, fields.kgDelta, kgMax) ?? {});
  }
  if ("restSec" in fields && takesRest(item.section, kind)) out.restSec = fields.restSec;
  return out;
};

/**
 * The columns that copy `source`'s setup onto `target`: sets always, targets only between items of
 * the same kind, and rest only between two items with a rest timer (not a warm-up or a run).
 */
export const copySetup = (
  source: BulkItem,
  sourceKind: ExerciseKind,
  target: BulkItem,
  targetKind: ExerciseKind
): BulkChanges => ({
  sets: source.sets,
  ...(sourceKind === targetKind
    ? { targetMin: source.targetMin, targetMax: source.targetMax }
    : {}),
  ...(takesRest(source.section, sourceKind) && takesRest(target.section, targetKind)
    ? { restSec: source.restSec }
    : {}),
});
