import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { cachedEquipment, cachedExercises, cachedProgressSets } from "../db/historyCache";
import { loadGoals } from "../db/goals";
import { goalSpec } from "../achievements/goals";
import { loadAllPlanEvents, loadAllPlans } from "../db/loadPlans";
import { loadPresetExerciseIds } from "../db/templates";
import type { SelectExercise, SelectGoal, SelectLoadPlan, SelectLoadPlanEvent } from "../db/types";
import { loadFinishedWorkouts } from "../db/workouts";
import {
  comingPill,
  gainPills,
  goalRows,
  type GoalExercise,
  type GoalInput,
  type GoalPill,
  type GoalRow,
} from "../workout/goalProgress";
import type { BandInfo, ProgressSet } from "../workout/progress/types";
import { useEvent } from "./EventContext";

const exerciseInfo = (rows: SelectExercise[]) =>
  new Map<string, GoalExercise>(
    rows.map(e => [e.id, { name: e.name, external: e.loadStyle === "external" }])
  );

/** Goals and plans as goalProgress reads them */
export const goalInputs = (
  goals: SelectGoal[],
  plans: SelectLoadPlan[],
  events: SelectLoadPlanEvent[],
  exercises: SelectExercise[]
): GoalInput[] => {
  const byId = new Map(exercises.map(e => [e.id, e]));
  return [
    ...goals.flatMap(g => {
      const e = byId.get(g.exerciseId);
      return e
        ? [{ kind: "goal" as const, id: g.id, exerciseId: g.exerciseId, spec: goalSpec(g, e), createdAt: g.createdAt }]
        : [];
    }),
    ...plans.map(p => ({
      kind: "plan" as const,
      id: p.id,
      exerciseId: p.exerciseId,
      loadKg: p.loadKg,
      targetKg: p.targetKg,
      archivedAt: p.archivedAt,
      events: events.filter(ev => ev.planId === p.id),
    })),
  ];
};

/**
 * The Goals card's rows. Sets, exercises and bands come from the Progress tab's own data; goals and
 * plans load on focus, on a calendar reload and on `reload()`.
 */
export const useGoalRows = (
  data: { sets: ProgressSet[]; exerciseRows: SelectExercise[]; bands: Map<string, BandInfo> } | null,
  now: Date
) => {
  const { dataVersion } = useEvent();
  const [loaded, setLoaded] = useState<{
    goals: SelectGoal[];
    plans: SelectLoadPlan[];
    events: SelectLoadPlanEvent[];
  } | null>(null);
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      Promise.all([loadGoals(), loadAllPlans(), loadAllPlanEvents()])
        .then(([goals, plans, events]) => live && setLoaded({ goals, plans, events }))
        .catch(e => console.warn("Failed to load goals", e));
      return () => {
        live = false;
      };
    }, [dataVersion, tick])
  );
  const rows = useMemo<GoalRow[] | null>(() => {
    if (!data || !loaded) return null;
    const inputs = goalInputs(loaded.goals, loaded.plans, loaded.events, data.exerciseRows);
    return goalRows(inputs, exerciseInfo(data.exerciseRows), data.sets, data.bands, now);
  }, [data, loaded, now]);
  return { rows, reload: () => setTick(t => t + 1) };
};

/**
 * The calendar's pills: coming sessions by routine id, done ones by event id. Loaded the way the
 * week view loads its other per-event maps (WeekPager).
 */
export const loadGoalPills = async (now: Date) => {
  const [goals, plans, events, sets, exercises, equipment, presetExercises, workouts] = await Promise.all([
    loadGoals(),
    loadAllPlans(),
    loadAllPlanEvents(),
    cachedProgressSets(),
    cachedExercises(),
    cachedEquipment(),
    loadPresetExerciseIds(),
    loadFinishedWorkouts(),
  ]);
  const bands = new Map<string, BandInfo>(
    equipment.map(b => [b.id, { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength }])
  );
  const info = exerciseInfo(exercises);
  const inputs = goalInputs(goals, plans, events, exercises);
  const withGoal = new Set(inputs.map(i => i.exerciseId));
  const own = sets.filter(s => withGoal.has(s.exerciseId));
  const rows = goalRows(inputs, info, own, bands, now);
  const coming = new Map<number, GoalPill>();
  for (const [presetId, ids] of presetExercises) {
    const pill = comingPill(rows, ids);
    if (pill) coming.set(presetId, pill);
  }
  const byWorkout = gainPills(inputs, info, own, workouts, bands);
  const done = new Map<number, GoalPill>();
  for (const w of workouts) {
    const pill = byWorkout.get(w.id);
    if (pill && w.eventId != null) done.set(w.eventId, pill);
  }
  return { coming, done };
};
