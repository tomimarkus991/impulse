import { SECTIONS } from "../labels";
import { parseWeGuardrail } from "./actionJson";
import { planFixWrites, type FixWrites, type PlanExercise } from "./applyFix";
import { isLive } from "./index";
import type { Fix, GuardrailAction, PainRow, WeGuardrail } from "./types";

/** Whether a fix for this warning is already queued or running, so tapping again adds nothing */
export const hasLiveFix = (key: string, actions: GuardrailAction[], now: Date) =>
  actions.some(a => a.key === key && isLive(a, now));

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

/**
 * A pain row's exercises: its set's card (or its skipped card), and the warm-up step the set was
 * done as, so a skip fix matches the card the next workout has
 */
export const painExercises = (j: {
  setExerciseId: string | null;
  setCardExerciseId: string | null;
  skipCardExerciseId: string | null;
}) => ({
  exerciseId: j.setCardExerciseId ?? j.skipCardExerciseId ?? null,
  stepExerciseId: j.setExerciseId ?? null,
});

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
  ids: { exerciseId: string | null; stepExerciseId: string | null },
  log: {
    id?: string;
    kind?: string;
    status: string;
    cause: string | null;
    /** A gone log's last day, yyyy-MM-dd */
    goneOn?: string | null;
    massageType?: string | null;
    intensity?: number | null;
  } | null
): PainRow => ({
  date: r.date,
  kind: r.kind as PainRow["kind"],
  part: r.part,
  side: r.side as PainRow["side"],
  score: r.score,
  reason: r.reason,
  workoutId: r.workoutId,
  exerciseId: ids.exerciseId,
  stepExerciseId: ids.stepExerciseId,
  ongoing: log?.status === "ongoing",
  cause: log?.cause ?? null,
  ...(log?.status === "gone" && { gone: true as const, goneOn: log.goneOn ?? null }),
  ...(log?.kind === "massage" && {
    logId: log.id ?? null,
    massage: { type: log.massageType ?? null, intensity: log.intensity ?? null },
  }),
});

/** The add-back action that added the exercise; null when no add-back added it */
export const addedByOf = (g: WeGuardrail | null): string | null =>
  g?.added ? (g.addedBy ?? g.actionIds[0] ?? null) : null;

/** What Undo does to one exercise's guardrail part; null when there is nothing to undo */
export type UndoStep =
  | { kind: "remove" }
  | { kind: "unskip"; plannedSets: number; status: string; guardrail: WeGuardrail }
  /** `exerciseId`: the exercise an easier step stood in for, swapped back */
  | { kind: "restore"; plannedSets: number; exerciseId?: string }
  /** Only `actionId`'s part goes from an added exercise, which stays with its add-back */
  | { kind: "strip"; plannedSets: number; guardrail: WeGuardrail };

/**
 * Undo on the exercise's line (no `actionId`), or on the workout-wide line of `actionId`: that
 * removes an added exercise only when `actionId` is the add-back that added it
 */
export const undoStep = (g: WeGuardrail | null, actionId?: string): UndoStep | null => {
  if (!g || g.undone) return null;
  if (g.added && actionId != null && addedByOf(g) === actionId) return { kind: "remove" };
  // An added-back exercise a pain fix skipped comes back still added back
  if (g.skipped)
    return {
      kind: "unskip",
      plannedSets: g.plannedSetsBefore,
      status: g.statusBefore ?? (g.added ? "added" : "planned"),
      guardrail: g.added
        ? {
            ...g,
            actionIds: actionId ? g.actionIds.filter(id => id !== actionId) : g.actionIds,
            skipped: false,
          }
        : { ...g, undone: true },
    };
  if (g.added && actionId != null && addedByOf(g) !== actionId)
    return {
      kind: "strip",
      plannedSets: g.plannedSetsBefore,
      guardrail: {
        ...g,
        actionIds: g.actionIds.filter(id => id !== actionId),
        loadPct: null,
        noBump: false,
      },
    };
  if (g.added) return { kind: "remove" };
  return {
    kind: "restore",
    plannedSets: g.plannedSetsBefore,
    ...(g.swappedFrom ? { exerciseId: g.swappedFrom } : {}),
  };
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

/**
 * Fixes that only change set counts and loads, so they can be written again over restored counts.
 * An ease back in swaps its easier step back first (the reset's `exerciseId`) and swaps again.
 */
const REPLAYABLE = new Set(["cap", "deload", "lighter", "easeIn", "easeSpot"]);

/**
 * An action written into this workout as it was for this workout: an ease in or ease back in
 * already moved its step on, so it replays the step this workout got
 */
const asWritten = (a: GuardrailAction): GuardrailAction => {
  if (a.fix?.kind === "easeIn")
    return { ...a, fix: { kind: "easeIn", step: Math.max(0, a.fix.step - 1) } };
  if (a.fix?.kind === "easeSpot")
    return { ...a, fix: { ...a.fix, step: Math.max(1, a.fix.step - 1) } };
  return a;
};

/**
 * A new ease-in tapped on a start card when an old one was already written into this workout
 * (the old one is undone in `actions`). Every exercise with a live guardrail goes back to its
 * sets before any fix (`resets`), then the set-count fixes written here run again with the new
 * one (`writes`), so only the old ease-in's part goes. An ease-in written here replays its own
 * step. Exercises the user undid stay as they are; skips and add-backs are not run again, so an
 * exercise the user removed or unskipped stays that way. An easier step goes back to the
 * exercise it stood in for (`exerciseId`) and is swapped again from `easier`. `planned` holds the
 * exercise ids with an active tendon plan, which an ease back in leaves out (planFixWrites).
 */
export const replanWorkout = (
  exercises: PlanExercise[],
  actions: GuardrailAction[],
  workoutId: string,
  newActionId: string,
  lastSets: Map<string, number>,
  now: Date,
  planned: Set<string>,
  easier: Map<string, string> = new Map()
): {
  resets: { weId: string; plannedSets: number; guardrail: WeGuardrail; exerciseId?: string }[];
  writes: FixWrites;
} => {
  const resets = exercises.flatMap(e =>
    // A required drill isn't a set-count fix: replaying the fixes keeps it as it is
    e.guardrail && !e.guardrail.undone && !e.guardrail.drill && e.status !== "skipped"
      ? [
          {
            weId: e.id,
            plannedSets: e.guardrail.plannedSetsBefore,
            guardrail: { ...e.guardrail, actionIds: [...e.guardrail.actionIds], undone: true },
            ...(e.guardrail.swappedFrom ? { exerciseId: e.guardrail.swappedFrom } : {}),
          },
        ]
      : []
  );
  const reset = new Map(resets.map(r => [r.weId, r]));
  const plan = exercises
    .filter(e => !e.guardrail?.undone)
    .map(e => {
      const r = reset.get(e.id);
      return r
        ? {
            ...e,
            exerciseId: r.exerciseId ?? e.exerciseId,
            plannedSets: r.plannedSets,
            guardrail: r.guardrail,
          }
        : e;
    });
  const redo = actions.flatMap((a): GuardrailAction[] => {
    if (a.kind !== "fix" || !a.fix || a.undoneAt) return [];
    if (a.id === newActionId) return [a];
    if (a.appliedWorkoutId !== workoutId || !REPLAYABLE.has(a.fix.kind)) return [];
    // Written here already moved its step on; replay the step this workout got
    return [asWritten(a)];
  });
  return { resets, writes: planFixWrites(plan, redo, lastSets, now, planned, undefined, easier) };
};

/**
 * An exercise as the finish page's routine changes see it: the sets planned before a fix that
 * still applies (a lighter day isn't the routine getting shorter), and whether a guardrail
 * skipped it (not a reason to drop it from the routine), and the routine exercise an easier step
 * was swapped in for (the routine keeps its own exercise)
 */
export const routineCounts = (we: {
  status: string;
  plannedSets: number;
  guardrail: string | null;
}) => {
  const g = parseWeGuardrail(we.guardrail);
  const live = g != null && !g.undone;
  return {
    // A lighter version of the workout isn't the routine getting shorter either
    plannedSets: live ? g.plannedSetsBefore : (g?.version?.plannedSetsBefore ?? we.plannedSets),
    guardrailSkip: live && g.skipped && we.status === "skipped",
    ...(live && g.swappedFrom ? { routineExerciseId: g.swappedFrom } : {}),
  };
};

/** Fixes that scale each exercise on its own, so they can run again on some exercises only */
const PER_EXERCISE = new Set(["deload", "lighter", "easeIn", "easeSpot"]);

/**
 * After Undo on one fix's workout-wide line: the exercises it restored (`weIds`) get the other
 * set-count fixes written here back, so undoing a lighter day keeps the ease-in. A cap isn't run
 * again: it shares its sets across the pattern's exercises. An ease-in replays the step this
 * workout got, an ease back in too, swapping to the easier step again (`swaps`, from `easier`).
 * Only `updates` and `swaps` are meant to be written: the actions already moved on. `planned` holds
 * the exercise ids with an active tendon plan, which an ease back in leaves out (planFixWrites).
 */
export const reapplyAfterUndo = (
  exercises: PlanExercise[],
  actions: GuardrailAction[],
  workoutId: string,
  weIds: string[],
  lastSets: Map<string, number>,
  now: Date,
  planned: Set<string>,
  easier: Map<string, string> = new Map()
) => {
  const redo = actions.flatMap((a): GuardrailAction[] => {
    if (a.kind !== "fix" || !a.fix || a.undoneAt || a.appliedWorkoutId !== workoutId) return [];
    if (!PER_EXERCISE.has(a.fix.kind)) return [];
    return [asWritten(a)];
  });
  const ids = new Set(weIds);
  const plan = exercises.filter(e => ids.has(e.id));
  if (!redo.length || !plan.length) return { updates: [], swaps: [] };
  const { updates, swaps } = planFixWrites(plan, redo, lastSets, now, planned, undefined, easier);
  return { updates, swaps };
};
