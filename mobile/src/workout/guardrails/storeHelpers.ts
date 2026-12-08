import { SECTIONS } from "../labels";
import { isLive } from "./index";
import type { Fix, GuardrailAction, PainRow, WeGuardrail } from "./types";

/** Exercises as the workout shows them: warm-up, main, accessory, each by position */
export const inWorkoutOrder = <T extends { section: string; position: number }>(rows: T[]) => {
  const rank = (s: string) => {
    const i = SECTIONS.indexOf(s as (typeof SECTIONS)[number]);
    return i < 0 ? SECTIONS.length : i;
  };
  return [...rows].sort((a, b) => rank(a.section) - rank(b.section) || a.position - b.position);
};

/**
 * Last time's working set count per exercise: from the latest finished workout with working sets
 * of it. `rows` are counts per exercise and workout.
 */
export const lastSetCounts = (rows: { exerciseId: string; startedAt: string; n: number }[]) => {
  const latest = new Map<string, { startedAt: string; n: number }>();
  for (const r of rows) {
    const cur = latest.get(r.exerciseId);
    if (!cur || r.startedAt > cur.startedAt) latest.set(r.exerciseId, r);
  }
  return new Map([...latest].map(([id, r]) => [id, r.n]));
};

/** Positions for exercises added at the end of the main section, as addSessionExercise's caller picks */
export const addPositions = (rows: { section: string; position: number }[], count: number) => {
  const after = Math.max(-1, ...rows.filter(r => r.section === "main").map(r => r.position)) + 1;
  return Array.from({ length: count }, (_, i) => after + i);
};

/** A pain row's exercise: the set's own step exercise, else its card's, else the skipped card's */
export const painExerciseId = (j: {
  setExerciseId: string | null;
  setCardExerciseId: string | null;
  skipCardExerciseId: string | null;
}) => j.setExerciseId ?? j.setCardExerciseId ?? j.skipCardExerciseId ?? null;

export const toPainRow = (
  r: {
    date: string;
    kind: string;
    part: string;
    side: string | null;
    score: number;
    reason: string | null;
    workoutId: string | null;
  },
  exerciseId: string | null
): PainRow => ({
  date: r.date,
  kind: r.kind as PainRow["kind"],
  part: r.part,
  side: r.side as PainRow["side"],
  score: r.score,
  reason: r.reason,
  workoutId: r.workoutId,
  exerciseId,
});

/** What Undo does to one exercise's guardrail part; null when there is nothing to undo */
export type UndoStep =
  { kind: "remove" } | { kind: "unskip" } | { kind: "restore"; plannedSets: number };

export const undoStep = (g: WeGuardrail | null): UndoStep | null => {
  if (!g || g.undone) return null;
  if (g.added) return { kind: "remove" };
  if (g.skipped) return { kind: "unskip" };
  return { kind: "restore", plannedSets: g.plannedSetsBefore };
};

/**
 * Live ease-ins a new ease-in replaces: a new break makes a new rampUp key, and two ease-ins at
 * once would cut the sets twice
 */
export const supersededEaseIns = (fix: Fix, actions: GuardrailAction[], now: Date) =>
  fix.kind === "easeIn"
    ? actions.filter(a => a.fix?.kind === "easeIn" && isLive(a, now)).map(a => a.id)
    : [];

/**
 * The actions applyGuardrailFixes writes into a workout: live ones not already written into it
 * (a fix tapped on a start card would otherwise cut a deload's sets a second time), or only the
 * one asked for
 */
export const actionsToApply = (
  actions: GuardrailAction[],
  workoutId: string,
  now: Date,
  onlyActionId?: string
) =>
  actions.filter(
    a =>
      isLive(a, now) &&
      a.appliedWorkoutId !== workoutId &&
      (onlyActionId == null || a.id === onlyActionId)
  );
