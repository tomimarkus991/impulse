/**
 * An ease back in's required spot warm-up (spec 2.5): the spot's drills go first in Warm-up, and
 * the exercises it eased stay locked until every drill is done or the user skips the warm-up.
 */
import type { PainSpot } from "../setTags";
import { spotLabel } from "./pain";
import type { GuardrailAction, WeGuardrail } from "./types";

/** A drill row an ease back in requires and its action hasn't been undone on */
const requires = (g: WeGuardrail | null, actionId: string): g is WeGuardrail =>
  !!g?.drill && !g.undone && g.actionIds.includes(actionId);

/**
 * What writing an ease back in's drills into a workout does: drills already in its Warm-up
 * section (the user added the sore-spot card first) become the required ones (`marks`), so
 * none is there twice; a drill in another section is left as it is, neither added again nor
 * required (it may come after the eased exercises); the rest are added (`inserts`, exercise ids
 * in drill order).
 */
export const planSpotDrills = (
  rows: {
    id: string;
    exerciseId: string;
    section: string;
    plannedSets: number;
    guardrail: WeGuardrail | null;
  }[],
  drillIds: string[],
  actionId: string
) => {
  const marks: { weId: string; guardrail: WeGuardrail }[] = [];
  const inserts: string[] = [];
  for (const id of drillIds) {
    if (rows.some(r => r.section !== "warmup" && r.exerciseId === id)) continue;
    const have = rows.find(r => r.section === "warmup" && r.exerciseId === id);
    if (!have) inserts.push(id);
    else if (!requires(have.guardrail, actionId))
      marks.push({
        weId: have.id,
        guardrail: {
          actionIds: [actionId],
          plannedSetsBefore: have.plannedSets,
          loadPct: null,
          noBump: false,
          // The user's own drill: Undo keeps it in the workout
          added: false,
          skipped: false,
          undone: false,
          drill: true,
        },
      });
  }
  return { marks, inserts };
};

/** A workout_exercise as the lock reads it */
export type LockRow = {
  id: string;
  status: string;
  plannedSets: number;
  sets: { skipped: boolean }[];
  guardrail: WeGuardrail | null;
};

const confirmed = (r: LockRow) => r.sets.filter(s => !s.skipped).length;

/** Every planned set confirmed, by hand or by the warm-up timer; a skipped set isn't done */
export const drillDone = (r: LockRow) => confirmed(r) >= Math.max(1, r.plannedSets);

/** An exercise the action eased that is still on: not undone, skipped or opened by a skip */
export const easedBy = (r: LockRow, actionId: string) =>
  !!r.guardrail &&
  !r.guardrail.undone &&
  r.guardrail.easeStep != null &&
  !r.guardrail.drillsSkipped &&
  r.status !== "skipped" &&
  r.guardrail.actionIds.includes(actionId);

export type SpotLock = {
  actionId: string;
  /** "traps", for "🔒 Finish the traps warm-up first" */
  spot: string;
  /** The drills not done yet */
  drills: string[];
};

/**
 * The locked exercises by workout_exercise id: each eased exercise of a live ease back in whose
 * required drills aren't all done. A workout without required drills (Undo took them back, or the
 * library lacks them) locks nothing.
 */
export const spotLocks = (rows: LockRow[], actions: GuardrailAction[]) => {
  const locks = new Map<string, SpotLock>();
  for (const a of actions) {
    if (a.kind !== "fix" || a.undoneAt || a.fix?.kind !== "easeSpot") continue;
    const left = rows.filter(r => requires(r.guardrail, a.id) && !drillDone(r)).map(r => r.id);
    if (!left.length) continue;
    const spot = spotLabel({ ...a.fix.spot, side: null } as PainSpot);
    for (const r of rows)
      if (easedBy(r, a.id) && !locks.has(r.id))
        locks.set(r.id, { actionId: a.id, spot, drills: left });
  }
  return locks;
};

/**
 * "Skip warm-up" on a locked exercise: the drills not done are skipped by the guardrail (a drill
 * with confirmed sets keeps them and skips its rest, `skipSets`), and every exercise the action
 * eased opens for this workout. A drill the user skipped already stays as it is.
 */
export const warmupSkipPlan = (rows: LockRow[], actionId: string) => {
  const skipExercises: { weId: string; guardrail: WeGuardrail }[] = [];
  const skipSets: { weId: string; count: number }[] = [];
  for (const r of rows) {
    if (!requires(r.guardrail, actionId) || drillDone(r) || r.status === "skipped") continue;
    if (confirmed(r) === 0)
      skipExercises.push({
        weId: r.id,
        guardrail: { ...r.guardrail, skipped: true, statusBefore: r.status },
      });
    else skipSets.push({ weId: r.id, count: Math.max(1, r.plannedSets) - r.sets.length });
  }
  const open = rows
    .filter(r => easedBy(r, actionId))
    .map(r => ({ weId: r.id, guardrail: { ...r.guardrail!, drillsSkipped: true } }));
  return { skipExercises, skipSets: skipSets.filter(s => s.count > 0), open };
};
