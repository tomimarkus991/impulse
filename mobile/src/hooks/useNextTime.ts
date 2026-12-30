import { useEffect, useMemo, useState } from "react";
import { loadEquipment } from "../db/equipment";
import { loadExercises } from "../db/exercises";
import { loadGuardrailPain } from "../db/guardrails";
import {
  exercisePlanRegions,
  loadActivePlans,
  loadPlanSessions,
  loadReachedPlans,
} from "../db/loadPlans";
import { routineRowFor } from "../db/stepSuggestions";
import type { SelectExercise } from "../db/types";
import { loadHistory, type SessionDetail } from "../db/workoutSession";
import { ymd } from "../workout/guardrails/history";
import { guardedExerciseIds } from "../workout/guardrails/guarded";
import { exerciseRegions } from "../workout/guardrails/regions";
import { planNextTime, planStatus, type LoadPlan, type PlanSession } from "../workout/loadPlan";
import { nextBump, nextTimeLines, type NextTimeExercise } from "../workout/nextTime";
import { stepSuggestion } from "../workout/progression";
import type { BandInfo } from "../workout/progress/types";
import { startRowsFor } from "../workout/startRows";
import { lastWorkSets } from "../workout/vsLast";
import { useGuardrails } from "./useGuardrails";

/**
 * The finish page's "Next time" lines (spec 22 §2): per exercise, the bump the next workout would
 * start with (bumpRows with this workout as last time) or a step suggestion, which wins. A free
 * workout has no routine to plan for, so it gets none. An exercise on a tendon plan starts at the
 * plan's kg, so it gets neither a bump nor a suggestion, while this workout is still its latest:
 * today's plans aren't the "next time" of a page reopened after later workouts. Such an exercise
 * gets the plan's line instead (planNextTime), as does one whose plan reached its target in this
 * workout. `tick` reloads, after a Use.
 */
export const useNextTime = (detail: SessionDetail, tick = 0) => {
  const { workout } = detail;
  // Its own: the workout screen's is off once the workout ended
  const guardrails = useGuardrails();
  const [loaded, setLoaded] = useState<{
    exercises: NextTimeExercise[];
    library: Map<string, SelectExercise>;
  } | null>(null);

  useEffect(() => {
    const presetId = workout.presetId;
    if (presetId == null) return;
    let live = true;
    (async () => {
      const ids = [...new Set(detail.exercises.map(we => we.exerciseId))];
      const [history, all, equipment, plans, reachedHere, pain] = await Promise.all([
        loadHistory(ids, ""),
        loadExercises(),
        loadEquipment(),
        loadActivePlans(),
        loadReachedPlans(new Date(workout.startedAt).toISOString()),
        loadGuardrailPain(),
      ]);
      // A finish page reopened later: what came after this workout isn't its "next time", and the
      // plans of now only pace the exercises it is still the latest workout of
      const later = new Set(
        [...history]
          .filter(([, list]) => list.some(e => e.startedAt > workout.startedAt))
          .map(([id]) => id)
      );
      const planKg = new Map(
        plans.filter(p => !later.has(p.exerciseId)).map(p => [p.exerciseId, p.loadKg])
      );
      // The plans a line is said for, with the sessions their status counts (this one included)
      const planned = new Map<string, LoadPlan>(
        [...reachedHere, ...plans]
          .filter(p => ids.includes(p.exerciseId) && !later.has(p.exerciseId))
          .map(p => [p.exerciseId, p])
      );
      const planSessions = new Map<string, PlanSession[]>(
        await Promise.all(
          [...planned.values()].map(
            async p => [p.exerciseId, await loadPlanSessions(p.exerciseId, p.loadSince)] as const
          )
        )
      );
      const today = ymd(new Date());
      for (const [id, list] of history)
        history.set(
          id,
          list.filter(e => e.startedAt <= workout.startedAt)
        );
      const bands: BandInfo[] = equipment
        .filter(b => !b.archived)
        .map(b => ({ id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength }));
      const bandsById = new Map(
        equipment.map(b => [
          b.id,
          { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength },
        ])
      );
      const exercises = detail.exercises
        // The warm-up timer's seconds rows and re-warm drills plan nothing for next time
        .filter(we => !we.timed && !we.rewarm && we.sets.some(s => !s.warmup && !s.skipped))
        // One line per exercise and section: its first card, as Use changes the routine's first row
        .sort((a, b) => a.position - b.position)
        .filter(
          (we, i, list) =>
            list.findIndex(o => o.exerciseId === we.exerciseId && o.section === we.section) === i
        )
        .map((we): NextTimeExercise => {
          const entries = history.get(we.exerciseId) ?? [];
          const last = entries.find(e => e.workoutExerciseId === we.id) ?? null;
          const planLoadKg = planKg.get(we.exerciseId) ?? null;
          const start = startRowsFor(we, lastWorkSets(last), last, {
            bands,
            bandsById,
            planLoadKg,
          });
          const bump =
            start.bump && last?.targetMax != null
              ? nextBump(
                  start.bump.kinds,
                  we.exercise.kind,
                  start.loadStepKg,
                  start.timeStepSec,
                  last.targetMax
                )
              : null;
          const row = routineRowFor({ presetId, exerciseId: we.exerciseId, section: we.section });
          return {
            weId: we.id,
            name: we.exercise.name,
            exerciseId: we.exerciseId,
            section: we.section,
            kind: we.exercise.kind,
            bump,
            held: start.held != null ? `Set ${start.held} had nothing left` : null,
            plan: (() => {
              const p = planned.get(we.exerciseId);
              if (!p) return null;
              const sessions = planSessions.get(we.exerciseId) ?? [];
              const status = planStatus(p, sessions, pain, exercisePlanRegions(we.exercise), today);
              return planNextTime(p, status, sessions, workout.id, today, we.exercise.loadStyle);
            })(),
            // No row in the routine: Use would have nothing to change; a tendon plan paces it
            suggestion:
              row && planLoadKg == null
                ? stepSuggestion({
                    exercise: we.exercise,
                    all,
                    history: entries,
                    presetId,
                    loadStepKg: start.loadStepKg,
                    stepSeenAt: row.stepSeenAt,
                    blocked: false,
                    planned: { loadKg: row.loadKg, setLoadsKg: row.setLoadsKg, bands: row.bands },
                  })
                : null,
          };
        });
      if (live) setLoaded({ exercises, library: new Map(all.map(e => [e.id, e])) });
    })().catch(e => console.warn("Finish page: next time failed to load", e));
    return () => {
      live = false;
    };
  }, [workout.id, workout.presetId, tick]);

  return useMemo(() => {
    const data = guardrails.data;
    // Waits for the warnings too, so a guarded suggestion never flashes in and out
    if (!loaded || !data) return [];
    const guarded = guardedExerciseIds(
      data.watched,
      data.actions,
      detail.exercises.map(we => {
        const e = loaded.library.get(we.exerciseId) ?? we.exercise;
        return {
          exerciseId: we.exerciseId,
          pattern: e.pattern,
          section: we.section,
          regions: exerciseRegions(e),
        };
      }),
      new Date()
    );
    return nextTimeLines({ exercises: loaded.exercises, guarded });
  }, [loaded, guardrails.data, detail.exercises]);
};
