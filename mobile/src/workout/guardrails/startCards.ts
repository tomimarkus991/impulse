import type { LoadStyle } from "../../db/types";
import type { BumpKind } from "../progression";
import type { PainSpot } from "../setTags";
import type { SetDraft } from "../types";
import type { Watched } from "./index";
import { spotLabel } from "./pain";
import { addedByOf } from "./storeHelpers";
import { EASE_STEPS, type GuardrailAction, type WeGuardrail } from "./types";

/** An exercise of the open workout, as the start cards need it */
type CardExercise = { exerciseId: string; pattern: string | null; section: string; status: string };

/**
 * The open warnings to show as cards at the start of a workout (spec 1.3): ramp-up, deload and
 * running on empty touch every workout; a volume jump one with an exercise of its pattern; pain one
 * with an exercise it would skip. Dropped out lives on the Progress tab only. A warning trained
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
  return watched.filter(w => {
    if (w.state !== "open") return false;
    if (
      actions.some(
        a =>
          a.key === w.key &&
          ((a.kind === "override" && Date.parse(a.createdAt) >= start) ||
            (a.kind === "fix" && a.appliedWorkoutId === workout.id && !a.undoneAt))
      )
    )
      return false;
    const fix = w.fix;
    switch (w.rule) {
      case "rampUp":
      case "deload":
      case "empty":
        return true;
      case "volume":
        return fix?.kind === "cap" && work.some(e => e.pattern === fix.pattern);
      case "pain":
        return fix?.kind === "skip" && work.some(e => fix.exerciseIds.includes(e.exerciseId));
      case "droppedOut":
        return false;
    }
  });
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
        return [{ actionId: a.id, text: "Deload week · half the sets", hero: null }];
      case "lighter":
        return [{ actionId: a.id, text: "Lighter day · 70% of sets", hero: null }];
      default:
        return [];
    }
  });
};

const setsText = (n: number) => `${n} ${n === 1 ? "set" : "sets"}`;

/**
 * The green line under an exercise's header for its part of the fixes (spec 1.4); null when it
 * has none or it was undone. `load` is the eased first row's kg (easedLoadText). An added-back
 * exercise another fix changed too reads "Added back · 60% · 2 sets".
 */
export const exerciseLine = (
  g: WeGuardrail | null,
  actionsById: Map<string, GuardrailAction>,
  plannedSets: number,
  load: string | null
): string | null => {
  if (!g || g.undone) return null;
  const by = addedByOf(g);
  const others = g.actionIds.filter(id => id !== by);
  if (g.added && !others.length) return "Added back";
  const rest = fixLine(g, others, actionsById, plannedSets, load);
  return g.added ? `Added back · ${rest}` : rest;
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
    return skip?.kind === "skip" ? `Skipped 🛡 ${spotLabel(skip.spot as PainSpot)}` : "Skipped 🛡";
  }
  const sets = setsText(plannedSets);
  if (g.loadPct != null) return `${pct(g.loadPct)} · ${sets}${load ? `, ${load}` : ""}`;
  const kinds = new Set(fixes.map(f => f.kind));
  const name = kinds.has("cap")
    ? "Capped"
    : kinds.has("deload")
      ? "Deload"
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
      // The workout-wide Undo removes only the exercises its own add-back added
      "weId" in scope ? e.id === scope.weId : addedByOf(e.guardrail) === scope.actionId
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
