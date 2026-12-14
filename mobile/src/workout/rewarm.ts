/**
 * Coming back after a long pause (spec 2026-12-14): what is left to do, how big a warm-up it
 * needs, and which ease back ins need their spot drills again.
 */
import { easedBy, type LockRow } from "./guardrails/spotLock";
import type { GuardrailAction } from "./guardrails/types";
import { LONG_PAUSE_MS } from "./pauseSummary";
import { readyWarmup, type ReadyWarmupKey, type WarmupDrill } from "./readyWarmups";

export { LONG_PAUSE_MS };
/** From this long, a main exercise left gets the full warm-up, an accessory one a short one */
export const FULL_AFTER_MS = 2 * 60 * 60_000;
/** Drills in a short re-warm: the ready warm-up's first ones */
export const SHORT_DRILLS = 3;

export type RewarmSize = "none" | "short" | "full";
export type RewarmPick = RewarmSize | "finish";

type Row = Omit<LockRow, "sets"> & {
  section: string;
  sets: { skipped: boolean; warmup: boolean }[];
};

/**
 * A row with a working set neither done nor skipped; ramp-up sets don't count, and 0 planned sets
 * ("as many as last time") counts as 1
 */
export const isLeft = (r: Row) =>
  r.status !== "skipped" && r.sets.filter(s => !s.warmup).length < Math.max(1, r.plannedSets);

/** Main and Accessory rows left, in workout order; the old warm-up isn't what the body needs now */
export const leftToDo = <R extends Row>(rows: R[]) =>
  rows.filter(r => r.section !== "warmup" && isLeft(r));

export const rewarmPick = (pauseMs: number, left: { section: string }[]): RewarmPick => {
  if (!left.length) return "finish";
  const long = pauseMs >= FULL_AFTER_MS;
  if (left.some(r => r.section === "main")) return long ? "full" : "short";
  return long ? "short" : "none";
};

export const rewarmDrills = (
  key: ReadyWarmupKey,
  size: RewarmSize,
  library?: { has: (id: string) => boolean }
): WarmupDrill[] => {
  if (size === "none") return [];
  const { drills } = readyWarmup(key, library);
  return size === "full" ? drills : drills.slice(0, SHORT_DRILLS);
};

/** Live ease back ins with an eased exercise still left: their spot drills go in again */
export const spotsToRewarm = (rows: Row[], actions: GuardrailAction[]) =>
  actions.filter(
    a =>
      a.kind === "fix" &&
      !a.undoneAt &&
      a.fix?.kind === "easeSpot" &&
      rows.some(r => easedBy(r, a.id) && isLeft(r))
  );

/**
 * The finish page's checklist leaves out rows the re-warm added: they were for today only, so
 * they add, remove and reorder nothing in the routine. `items` are rows or their counts, by id.
 */
export const withoutRewarm = <I extends { id: string }>(
  items: I[],
  rows: { id: string; rewarm: boolean }[]
) => {
  const rewarm = new Set(rows.filter(r => r.rewarm).map(r => r.id));
  return items.filter(i => !rewarm.has(i.id));
};
