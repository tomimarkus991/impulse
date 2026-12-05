import type { ExerciseKind } from "../db/types";
import { MAX_TARGET } from "./formatTarget";
import { REST_WHEEL } from "./restInput";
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
 * value; the stepped field and any bound it pushes along become touched.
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
  const out: BulkTargets = { ...shown, [field]: next[field] };
  const nextTouched = new Set(touched).add(field);
  for (const f of ["min", "max"] as const)
    if (f !== field && next[f] !== resolved[f]) {
      out[f] = next[f];
      nextTouched.add(f);
    }
  return { shown: out, touched: nextTouched };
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

/**
 * Every kg of the item moved by `delta`: the one kg, or each set's kg when it has a list. 0 or
 * less empties a kg; `max` caps it. Null when there is nothing to change (no kg, or a 0 shift).
 */
export const shiftKg = (
  item: Pick<BulkItem, "loadKg" | "setLoadsKg">,
  delta: number,
  max: number
): Pick<BulkChanges, "loadKg" | "setLoadsKg"> | null => {
  if (!delta) return null;
  const shift = (kg: number | null) => {
    if (kg == null) return null;
    const n = roundKg(Math.min(max, kg + delta));
    return n <= 0 ? null : n;
  };
  const list = parseSetLoads(item.setLoadsKg);
  if (list) {
    if (list.every(kg => kg == null)) return null;
    return setLoadsChanges(list.map(shift));
  }
  if (item.loadKg == null) return null;
  return { loadKg: shift(item.loadKg) };
};

/** Whether a kg shift changes the item: it has a kg and isn't a distance. */
export const takesKgShift = (item: Pick<BulkItem, "loadKg" | "setLoadsKg">, kind: ExerciseKind) =>
  kind !== "distance" && shiftKg(item, 1, Infinity) != null;

/** Keeps min at or under max after one of them is written; a MAX top never moves. */
const orderBounds = (item: BulkItem, changes: BulkChanges): BulkChanges => {
  const min = "targetMin" in changes ? changes.targetMin! : item.targetMin;
  const max = "targetMax" in changes ? changes.targetMax! : item.targetMax;
  if (min == null || max == null || max === MAX_TARGET || min <= max) return changes;
  return "targetMin" in changes && !("targetMax" in changes)
    ? { ...changes, targetMax: min }
    : { ...changes, targetMin: max };
};

/**
 * The columns to write to one item for the touched fields. Targets skip a distance (typed km),
 * rest skips a warm-up (no rest timer), and the kg shift skips a distance and an item without kg.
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
  if ("restSec" in fields && item.section !== "warmup") out.restSec = fields.restSec;
  return out;
};

/**
 * The columns that copy `source`'s setup onto `target`: sets always, targets only between items of
 * the same kind, and rest only between two non-warm-ups (a warm-up has none to give or take).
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
  ...(source.section !== "warmup" && target.section !== "warmup"
    ? { restSec: source.restSec }
    : {}),
});
