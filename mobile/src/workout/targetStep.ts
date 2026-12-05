import { MAX_TARGET } from "./formatTarget";

/** A routine item's sets and target range while − / + step them; an empty bound is null. */
export type Targets = { sets: number; min: number | null; max: number | null };
export type TargetField = keyof Targets;

export const SETS_MAX = 20;
/** The highest typed bound; MAX_TARGET itself means "as many as you can" */
const BOUND_MAX = MAX_TARGET - 1;

const clampBound = (n: number) => Math.min(BOUND_MAX, n);

/**
 * One − / + step on sets or a bound. Sets stay 1 or more. A bound stepped below 1 empties, and an
 * empty bound stepped up starts at the other bound (or one step). Min never passes max: stepping
 * one past the other moves the other along. A MAX top stays until its chip turns it off.
 */
export const stepTargets = (
  t: Targets,
  field: TargetField,
  dir: 1 | -1,
  step: number = 1
): Targets => {
  if (field === "sets") return { ...t, sets: Math.min(SETS_MAX, Math.max(1, t.sets + dir)) };
  if (field === "max" && t.max === MAX_TARGET) return t;
  const other = field === "min" ? t.max : t.min;
  const from = t[field];
  let next: number | null;
  if (from == null) next = dir > 0 ? (other != null && other !== MAX_TARGET ? other : step) : null;
  else {
    const n = from + dir * step;
    next = n < 1 ? null : clampBound(n);
  }
  if (field === "min") {
    const max =
      next != null && t.max != null && t.max !== MAX_TARGET && next > t.max ? next : t.max;
    return { ...t, min: next, max };
  }
  const min = next != null && t.min != null && next < t.min ? next : t.min;
  return { ...t, min, max: next };
};
