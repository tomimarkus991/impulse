import { addDays } from "date-fns";
import type { BandInfo } from "../progress/types";
import type { SetDraft } from "../types";
import { easeSpotPct } from "./easeSpot";
import { capSets, EASE_STEPS, type Fix, type GuardrailAction, type WeGuardrail } from "./types";

/** A workout_exercise row of the just-started workout, as the planner needs it */
export type PlanExercise = {
  id: string;
  exerciseId: string;
  pattern: string | null;
  plannedSets: number;
  section: string;
  status: string;
  guardrail: WeGuardrail | null;
};

type SkipSpot = Extract<Fix, { kind: "skip" }>["spot"];

export type FixWrites = {
  updates: { weId: string; plannedSets: number; guardrail: WeGuardrail }[];
  adds: { exerciseId: string; plannedSets: number; guardrail: WeGuardrail }[];
  skips: { weId: string; spot: SkipSpot; guardrail: WeGuardrail }[];
  /** Exercises an ease back in swaps for their easier step, as "Change step" does */
  swaps: { weId: string; exerciseId: string }[];
  /** Actions written into this workout, with their new fix JSON (easeIn's step moved on) */
  applied: { id: string; fix: Fix }[];
};

const fresh = (we: PlanExercise): WeGuardrail => ({
  actionIds: [],
  plannedSetsBefore: we.plannedSets,
  loadPct: null,
  noBump: false,
  added: false,
  skipped: false,
  undone: false,
});

/**
 * A copy of the exercise's guardrail, never the input's object. After an Undo its old load % and
 * flags are dropped (Undo already restored plannedSetsBefore), so the new fix starts clean: only
 * the action ids and an add-back's `added` carry over.
 */
const base = (we: PlanExercise): WeGuardrail => {
  const old = we.guardrail;
  if (!old) return fresh(we);
  if (old.undone)
    return {
      ...fresh(we),
      actionIds: [...old.actionIds],
      added: old.added,
      ...(old.addedBy ? { addedBy: old.addedBy } : {}),
      // A lighter version picked before the fix stays on (workout/lightVersion)
      ...(old.version ? { version: old.version } : {}),
    };
  return { ...old, actionIds: [...old.actionIds] };
};

const SETS_PCT = { deload: 0.5, lighter: 0.7 } as const;

/**
 * What the live fixes write into a just-started workout (spec 2.2). `live` must hold only the
 * actions not yet applied to this workout (queued ones, and active ones applied to an earlier
 * workout): running an action twice on one workout would cut its sets twice. `lastSets` is last
 * time's working set count per exercise id, for plannedSets 0 ("as many as last time",
 * ghostValues.ts) and for an add-back, so it must also hold the add-back exercises that aren't in
 * the workout. `exercises` must be in workout order: a cap trims from the pattern's last one.
 * `now` starts a deload's 7 days at its first workout. With `home`, an add-back goes only into a
 * workout of a preset its exercise had working sets in (`presets`, null for no preset); in any
 * other workout it stays queued. `easier` is each exercise's easier step (easierSteps), which an
 * ease back in swaps to on its first step. `planned` holds the exercise ids with an active tendon
 * plan (load_plan): an ease back in leaves them out, as the plan already paces their load.
 *
 * Skips run first, whatever the order of `live`, so a skipped exercise takes no other fix.
 * Warm-up section and skipped exercises are left alone. A cap or skip with no matching exercise,
 * and a % fix in a workout with no working exercise, stay unapplied (queued for the next one).
 */
export const planFixWrites = (
  exercises: PlanExercise[],
  live: GuardrailAction[],
  lastSets: Map<string, number>,
  now: Date,
  planned: Set<string>,
  home?: { presetId: number | null; presets: Map<string, Set<number | null>> },
  easier: Map<string, string> = new Map()
): FixWrites => {
  const work = exercises.filter(e => e.section !== "warmup" && e.status !== "skipped");
  // Effective sets; 0 when plannedSets is 0 and there is no last time: the count can't be scaled
  const sets = new Map(
    work.map(e => [e.id, e.plannedSets > 0 ? e.plannedSets : (lastSets.get(e.exerciseId) ?? 0)])
  );
  /** Exercises still in the workout: a skip takes its exercises out for the fixes after it */
  const kept = () => work.filter(e => sets.has(e.id));
  const g = new Map<string, WeGuardrail>();
  const touch = (e: PlanExercise, actionId: string) => {
    const cur = g.get(e.id) ?? base(e);
    if (!cur.actionIds.includes(actionId)) cur.actionIds.push(actionId);
    cur.undone = false;
    g.set(e.id, cur);
    return cur;
  };
  // Rounded up, but always at least one set fewer than before (never below 1), so 2-3 set exercises also get lighter
  const scale = (e: PlanExercise, p: number) => {
    const n = sets.get(e.id)!;
    if (n > 1) sets.set(e.id, Math.min(n - 1, Math.ceil(n * p)));
  };
  const out: FixWrites = { updates: [], adds: [], skips: [], swaps: [], applied: [] };

  // Stable: the other fixes keep their order
  const skipsFirst = [...live].sort(
    (a, b) => Number(b.fix?.kind === "skip") - Number(a.fix?.kind === "skip")
  );
  for (const a of skipsFirst) {
    const fix = a.fix;
    if (!fix) continue;
    switch (fix.kind) {
      case "easeIn": {
        const p = EASE_STEPS[fix.step];
        if (p == null || !kept().length) break;
        for (const e of kept()) {
          scale(e, p);
          Object.assign(touch(e, a.id), { loadPct: p, noBump: true });
        }
        out.applied.push({ id: a.id, fix: { kind: "easeIn", step: fix.step + 1 } });
        break;
      }
      case "deload":
      case "lighter": {
        if (!kept().length) break;
        for (const e of kept()) {
          scale(e, SETS_PCT[fix.kind]);
          touch(e, a.id).noBump = true;
        }
        // A deload's 7 days run from its first workout, not from when it was queued
        out.applied.push({
          id: a.id,
          fix:
            fix.kind === "deload" && a.appliedWorkoutId == null
              ? { ...fix, until: addDays(now, 7).toISOString() }
              : fix,
        });
        break;
      }
      case "cap": {
        const mine = kept().filter(e => e.pattern === fix.pattern);
        if (!mine.length) break; // stays queued for a workout that has the pattern
        // Below one set per exercise, each keeps 1 (spec 2.1)
        let over =
          mine.reduce((n, e) => n + sets.get(e.id)!, 0) - Math.max(capSets(fix, now), mine.length);
        for (const e of [...mine].reverse()) {
          const cut = Math.min(over, sets.get(e.id)! - 1);
          if (cut > 0) {
            sets.set(e.id, sets.get(e.id)! - cut);
            over -= cut;
            touch(e, a.id);
          }
        }
        out.applied.push({ id: a.id, fix });
        break;
      }
      case "addBack": {
        // Like the other workout-wide fixes: a workout with nothing to train keeps it queued
        if (!kept().length) break;
        // Not this exercise's own workout (a triceps one in Legs): wait for one that is
        if (home && !home.presets.get(fix.exerciseId)?.has(home.presetId)) break;
        if (!exercises.some(e => e.exerciseId === fix.exerciseId)) {
          const n = lastSets.get(fix.exerciseId) ?? 3;
          out.adds.push({
            exerciseId: fix.exerciseId,
            plannedSets: n,
            guardrail: {
              actionIds: [a.id],
              plannedSetsBefore: n,
              loadPct: null,
              noBump: false,
              added: true,
              addedBy: a.id,
              skipped: false,
              undone: false,
            },
          });
        }
        out.applied.push({ id: a.id, fix });
        break;
      }
      case "easeSpot": {
        const hit = kept().filter(
          e => fix.exerciseIds.includes(e.exerciseId) && !planned.has(e.exerciseId)
        );
        // Stays queued for a workout with one of its exercises not on a tendon plan
        if (!hit.length) break;
        for (const e of hit) {
          const cur = Object.assign(touch(e, a.id), { noBump: true, easeStep: fix.step });
          const step = fix.step <= 1 ? easier.get(e.exerciseId) : undefined;
          if (step) {
            // The easier step at its own full load, with the same sets (spec 2.5)
            out.swaps.push({ weId: e.id, exerciseId: step });
            cur.swappedFrom = e.exerciseId;
          } else {
            // An ease in on the same exercise keeps the lower %
            cur.loadPct = Math.min(cur.loadPct ?? 1, easeSpotPct(fix.step));
          }
        }
        out.applied.push({ id: a.id, fix: { ...fix, step: fix.step + 1 } });
        break;
      }
      case "skip": {
        const hit = kept().filter(e => fix.exerciseIds.includes(e.exerciseId));
        if (!hit.length) break; // stays queued
        for (const e of hit) {
          const cur = touch(e, a.id);
          cur.skipped = true;
          cur.statusBefore = e.status;
          out.skips.push({ weId: e.id, spot: fix.spot, guardrail: cur });
          sets.delete(e.id);
        }
        out.applied.push({ id: a.id, fix });
        break;
      }
    }
  }
  for (const e of kept()) {
    const cur = g.get(e.id);
    if (cur) out.updates.push({ weId: e.id, plannedSets: sets.get(e.id)!, guardrail: cur });
  }
  return out;
};

/** Reps at the % (1 at least), or a hold's seconds at the % on 5 s steps (5 s at least) */
const fewerReps = <S extends { reps: number | null; seconds: number | null }>(
  s: S,
  p: number
): S => {
  if (s.seconds != null)
    return { ...s, seconds: Math.min(s.seconds, Math.max(5, Math.round((s.seconds * p) / 5) * 5)) };
  return s.reps != null ? { ...s, reps: Math.max(1, Math.round(s.reps * p)) } : s;
};

/** Rounds away float error (12.000000000000002) before a floor */
const clean = (x: number) => Math.round(x * 1e6) / 1e6;

/**
 * Rows after a guardrail's load % (spec 2.2, read at render): added kg × pct rounded down to the
 * plate step (an external load keeps one step at least); a banded row gets the weakest rated band that helps more than today's, as the banded
 * warm-ups pick (warmup.ts). A spot eased back in (easeStep) also takes a row with no kg or bands
 * down to the % of its reps or hold time (spec 2.5); an ease in keeps those. Rows are returned as they are when the guardrail is undone or has no
 * load %; warm-up rows are left alone.
 */
export const guardrailRows = (
  rows: (SetDraft | null)[],
  g: WeGuardrail | null,
  loadStepKg: number,
  bands: Map<string, BandInfo>,
  /** The load is the implement (a kettlebell), not kg added to bodyweight: it can't go to 0 */
  external = false
): (SetDraft | null)[] => {
  if (!g || g.undone || g.loadPct == null) return rows;
  const p = g.loadPct;
  const rated = [...bands.values()].filter(b => b.assistKg != null);
  return rows.map(
    r =>
      r &&
      (r.warmup
        ? r
        : {
            ...r,
            segments: r.segments.map(s => {
              if ((s.loadKg ?? 0) > 0) {
                // Without a usable plate step, just the %
                const kg =
                  loadStepKg > 0
                    ? clean(Math.floor(clean((s.loadKg! * p) / loadStepKg)) * loadStepKg)
                    : clean(s.loadKg! * p);
                return {
                  ...s,
                  loadKg: external && kg <= 0 ? Math.min(s.loadKg!, loadStepKg) : kg,
                };
              }
              if (!s.bands.length) return g.easeStep != null ? fewerReps(s, p) : s;
              // A band without a rating: its help is unknown, so keep it (as warmup.ts does)
              if (s.bands.some(u => bands.get(u.equipmentId)?.assistKg == null)) return s;
              // Today's help, a double wrap counting twice (as warmup.ts counts it)
              const help = s.bands.reduce(
                (kg, u) => kg + bands.get(u.equipmentId)!.assistKg! * u.wraps,
                0
              );
              const more = rated
                .filter(b => b.assistKg! > help)
                .sort((a, b) => a.assistKg! - b.assistKg!)[0];
              return more ? { ...s, bands: [{ equipmentId: more.id, wraps: 1 as const }] } : s;
            }),
          })
  );
};
