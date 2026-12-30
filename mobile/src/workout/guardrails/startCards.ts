import type { LoadStyle } from "../../db/types";
import type { BumpKind } from "../progression";
import type { PainSpot } from "../setTags";
import type { SetDraft } from "../types";
import type { Watched } from "./index";
import { spotLabel } from "./pain";
import { regionOf } from "./regions";
import { addedByOf } from "./storeHelpers";
import {
  EASE_STEPS,
  type Fix,
  type FixSpot,
  type GuardrailAction,
  type WeGuardrail,
} from "./types";

/** An exercise of the open workout, as the start cards need it; `regions` from exerciseRegions */
type CardExercise = {
  exerciseId: string;
  pattern: string | null;
  section: string;
  status: string;
  regions?: string[];
};

/**
 * The open warnings to show as cards at the start of a workout (spec 1.3): ramp-up, deload and
 * running on empty touch every workout; a volume jump one with an exercise of its pattern; pain one
 * with an exercise it would skip or that loads its spot's region, and its skip then covers those
 * too; a massage one with an exercise that loads one of its regions, skipping those. Dropped out lives on the Progress tab only. A warning trained
 * anyway since the workout started is gone, and so is one whose fix is already written into this
 * workout: a lighter day, cap or skip is no longer live once applied, so watchList calls it open
 * again, and a second tap would apply it twice.
 */
export const startCards = (
  watched: Watched[],
  actions: GuardrailAction[],
  exercises: CardExercise[],
  workout: { id: string; startedAt: string }
): Watched[] => {
  const work = exercises.filter(e => e.section !== "warmup" && e.status !== "skipped");
  const start = Date.parse(workout.startedAt);
  return watched.flatMap((w): Watched[] => {
    if (w.state !== "open") return [];
    if (
      actions.some(
        a =>
          a.key === w.key &&
          ((a.kind === "override" && Date.parse(a.createdAt) >= start) ||
            (a.kind === "fix" && a.appliedWorkoutId === workout.id && !a.undoneAt))
      )
    )
      return [];
    const fix = w.fix;
    switch (w.rule) {
      case "rampUp":
      case "deload":
      case "empty":
        return [w];
      case "volume":
        return fix?.kind === "cap" && work.some(e => e.pattern === fix.pattern) ? [w] : [];
      case "pain":
      case "massage":
        return painCard(w, work);
      case "droppedOut":
      // A side gap matches no exercises and has nothing to fix ahead of a workout (spec 8 §3.6)
      case "sideGap":
        return [];
    }
  });
};

/**
 * A pain or massage warning on this workout's exercises it would skip or ease, or that load its
 * regions (a massage's, else the pain spot's one), if any. A pain warning skips or eases back in
 * as its rule says (spec 2.5; older saved warnings skip); a massage skips. `here` lists this
 * workout's exercises the fix touches, for the card's chips.
 */
const painCard = (w: Watched, work: CardExercise[]): Watched[] => {
  const listed = w.fix?.kind === "skip" || w.fix?.kind === "easeSpot" ? w.fix : null;
  // A warning saved in an older action has no spot of its own, only its skip's
  const spot = w.spot ?? listed?.spot;
  const regions = w.regions ?? (spot ? [regionOf(spot)] : []);
  const here = work
    .filter(
      e => listed?.exerciseIds.includes(e.exerciseId) || e.regions?.some(r => regions.includes(r))
    )
    .map(e => e.exerciseId);
  if (!here.length || !spot) return [];
  const exerciseIds = [...new Set([...(listed?.exerciseIds ?? []), ...here])];
  const fixSpot = (listed?.spot ?? spot) as FixSpot;
  const ease = w.rule === "pain" && (w.painFix ?? listed?.kind) === "easeSpot";
  const fix: Fix = ease
    ? { kind: "easeSpot", exerciseIds, spot: fixSpot, step: 1 }
    : { kind: "skip", exerciseIds, spot: fixSpot };
  return [{ ...w, fix, here: [...new Set(here)] }];
};

/**
 * A pain skip card's "Ease them back in instead" (spec 2.5): the same exercises eased back in;
 * null on any other card
 */
export const easeInstead = (w: Watched): Watched | null =>
  w.rule === "pain" && w.fix?.kind === "skip"
    ? { ...w, fix: { kind: "easeSpot", exerciseIds: w.fix.exerciseIds, spot: w.fix.spot, step: 1 } }
    : null;

/**
 * A pain card with the chips the user unticked (`out`, exercise ids) left out of its fix: they
 * stay as they are, today and for the rest of an ease back in's climb
 */
export const leaveOut = (w: Watched, out: Set<string>): Watched => {
  const fix = w.fix;
  if (!out.size || (fix?.kind !== "skip" && fix?.kind !== "easeSpot")) return w;
  return {
    ...w,
    fix: { ...fix, exerciseIds: fix.exerciseIds.filter(id => !out.has(id)) },
    here: w.here?.filter(id => !out.has(id)),
  };
};

/** The text up to its first full stop: a card's short explanation */
export const firstSentence = (text: string) => {
  const i = text.indexOf(". ");
  return i < 0 ? text : text.slice(0, i + 1);
};

const pct = (p: number) => `${Math.round(p * 100)}%`;

export type WorkoutLine = { actionId: string; text: string; hero: string | null };

/**
 * The line at the top of a workout for each workout-wide fix written into it and not undone
 * (spec 1.4): "Easing in · day 2 of 3 · 80%", with the hero's "easing in 80%"
 */
export const workoutLines = (
  actions: GuardrailAction[],
  guardrails: (WeGuardrail | null)[]
): WorkoutLine[] => {
  const live = guardrails.filter((g): g is WeGuardrail => !!g && !g.undone);
  return actions.flatMap((a): WorkoutLine[] => {
    if (a.kind !== "fix" || a.undoneAt || !a.fix) return [];
    const mine = live.filter(g => g.actionIds.includes(a.id));
    if (!mine.length) return [];
    switch (a.fix.kind) {
      case "easeIn": {
        // The exercises' load % says which day this workout is, whatever the action moved on to
        const p =
          mine.find(g => g.loadPct != null)?.loadPct ??
          EASE_STEPS[Math.min(Math.max(a.fix.step, 1), EASE_STEPS.length) - 1];
        const day = EASE_STEPS.indexOf(p as (typeof EASE_STEPS)[number]) + 1 || a.fix.step;
        return [
          {
            actionId: a.id,
            text: `Easing in · day ${day} of 3 · ${pct(p)}`,
            hero: `easing in ${pct(p)}`,
          },
        ];
      }
      case "deload":
        return [{ actionId: a.id, text: "Lighter week · half the sets", hero: null }];
      case "lighter":
        return [{ actionId: a.id, text: "Lighter day · 70% of sets", hero: null }];
      case "easeSpot": {
        // The exercises say which step this workout got, whatever the action moved on to
        const step = mine.find(g => g.easeStep != null)?.easeStep ?? Math.max(1, a.fix.step - 1);
        const spot = spotLabel({ ...a.fix.spot, side: null } as PainSpot);
        return [{ actionId: a.id, text: `Easing ${spot} back in · step ${step} of 3`, hero: null }];
      }
      default:
        return [];
    }
  });
};

const setsText = (n: number) => `${n} ${n === 1 ? "set" : "sets"}`;

/**
 * The green line under an exercise's header for its part of the fixes (spec 1.4); null when it
 * has none or it was undone. `load` is the eased first row's kg (easedLoadText). An added-back
 * exercise another fix changed too reads "Added back · 60% · 2 sets". An easier step a spot's
 * ease back in swapped in names the exercise it stands in for, from `names`.
 */
export const exerciseLine = (
  g: WeGuardrail | null,
  actionsById: Map<string, GuardrailAction>,
  plannedSets: number,
  load: string | null,
  names?: Map<string, string>
): string | null => {
  if (!g || g.undone) return null;
  if (g.drill) return drillLine(g, actionsById);
  if (g.swappedFrom) {
    const name = names?.get(g.swappedFrom);
    return name ? `Easier step for ${name}` : "Easier step";
  }
  const by = addedByOf(g);
  const others = g.actionIds.filter(id => id !== by);
  if (g.added && !others.length) return "Added back";
  const rest = fixLine(g, others, actionsById, plannedSets, load);
  return g.added ? `Added back · ${rest}` : rest;
};

/** A spot drill an ease back in requires before its exercises (spec 2.5) */
const drillLine = (g: WeGuardrail, actionsById: Map<string, GuardrailAction>) => {
  const fix = g.actionIds.map(id => actionsById.get(id)?.fix).find(f => f?.kind === "easeSpot");
  if (fix?.kind !== "easeSpot") return "🛡 Warm-up first";
  const spot = spotLabel({ ...fix.spot, side: null } as PainSpot);
  return g.skipped ? `🛡 Skipped · ${spot} warm-up` : `🛡 Warm-up for easing ${spot} back in`;
};

const fixLine = (
  g: WeGuardrail,
  ids: string[],
  actionsById: Map<string, GuardrailAction>,
  plannedSets: number,
  load: string | null
) => {
  const fixes = ids.flatMap(id => {
    const fix = actionsById.get(id)?.fix;
    return fix ? [fix] : [];
  });
  if (g.skipped) {
    const skip = fixes.find(f => f.kind === "skip");
    return skip?.kind === "skip" ? `Skipped · ${spotLabel(skip.spot as PainSpot)}` : "Skipped";
  }
  const sets = setsText(plannedSets);
  if (g.loadPct != null) return `${pct(g.loadPct)} · ${sets}${load ? `, ${load}` : ""}`;
  const kinds = new Set(fixes.map(f => f.kind));
  const name = kinds.has("cap")
    ? "Capped"
    : kinds.has("deload")
      ? "Lighter week"
      : kinds.has("lighter")
        ? "Lighter"
        : "Fewer sets";
  return `${name} · ${sets}`;
};

/** The first working row's kg after the fix: "+12 kg" on a bodyweight exercise, else "48 kg" */
export const easedLoadText = (rows: (SetDraft | null)[], loadStyle: LoadStyle): string | null => {
  for (const r of rows) {
    if (!r || r.warmup) continue;
    const kg = r.segments.find(s => (s.loadKg ?? 0) > 0)?.loadKg;
    if (kg) return `${loadStyle === "bodyweight" ? "+" : ""}${kg} kg`;
  }
  return null;
};

/** Per row, how the guardrail changed it, for the green cells as bumpedByWe marks them */
export const guardrailRowKinds = (
  before: (SetDraft | null)[],
  after: (SetDraft | null)[]
): (BumpKind | null)[] =>
  after.map((r, i) => {
    const b = before[i];
    if (!r || !b || r === b) return null;
    if (r.segments.some((s, j) => s.loadKg !== b.segments[j]?.loadKg)) return "kg";
    if (r.segments.some((s, j) => JSON.stringify(s.bands) !== JSON.stringify(b.segments[j]?.bands)))
      return "band";
    return null;
  });

type UndoExercise = { id: string; name: string; guardrail: WeGuardrail | null; sets: number };
export type UndoLoss = { name: string; sets: number };

/**
 * The added-back exercises an Undo would remove with logged sets in them: on one exercise, or on
 * every exercise an action touched
 */
export const undoLosses = (
  exercises: UndoExercise[],
  scope: { weId: string } | { actionId: string }
): UndoLoss[] =>
  exercises
    .filter(e =>
      // The workout-wide Undo removes only the exercises its own add-back added; a spot drill
      // with sets stays (guardrailUndo)
      "weId" in scope
        ? e.id === scope.weId
        : addedByOf(e.guardrail) === scope.actionId && !e.guardrail?.drill
    )
    .filter(e => e.guardrail?.added && !e.guardrail.undone && e.sets > 0)
    .map(e => ({ name: e.name, sets: e.sets }));

/** The confirm before such an Undo, worded like removing an exercise; null when nothing is lost */
export const undoConfirm = (losses: UndoLoss[]): { title: string; message: string } | null => {
  if (!losses.length) return null;
  const n = losses.reduce((sum, l) => sum + l.sets, 0);
  const names = losses.map(l => l.name);
  const list =
    names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return {
    title: `Remove ${list}?`,
    message: `${losses.length === 1 ? "Its" : "Their"} ${n} logged ${n === 1 ? "set is" : "sets are"} deleted too.`,
  };
};
