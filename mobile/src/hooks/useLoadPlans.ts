import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { loadGuardrailPain } from "../db/guardrails";
import {
  loadActivePlans,
  loadDismissals,
  loadPlanSessions,
  loadReachedPlans,
} from "../db/loadPlans";
import type { PainRow } from "../workout/guardrails/types";
import type { LoadPlan, PlanSession } from "../workout/loadPlan";
import { useEvent } from "./EventContext";

type Dismissals = Awaited<ReturnType<typeof loadDismissals>>;

/**
 * The active tendon plans by exercise id, the dismissed plan offers and the pain rows their
 * statuses and offers read. Loads whenever the screen gains focus, again when the whole database
 * is replaced (a restore, dataVersion), and on `reload` after a plan or offer changes. With
 * `reachedSince` (an ISO time, a workout's start), also the plans that reached their target since,
 * by exercise id: their kg.
 */
export const useLoadPlans = (reachedSince?: string) => {
  const { dataVersion } = useEvent();
  const [state, setState] = useState<{
    plans: Map<string, LoadPlan>;
    dismissals: Dismissals;
    pain: PainRow[];
    reached: Map<string, number>;
  }>({ plans: new Map(), dismissals: new Map(), pain: [], reached: new Map() });
  const [tick, setTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      Promise.all([
        loadActivePlans(),
        loadDismissals(),
        loadGuardrailPain(),
        reachedSince != null ? loadReachedPlans(reachedSince) : [],
      ])
        .then(([plans, dismissals, pain, reached]) => {
          if (live)
            setState({
              plans: new Map(plans.map(p => [p.exerciseId, p])),
              dismissals,
              pain,
              reached: new Map(reached.map(p => [p.exerciseId, p.loadKg])),
            });
        })
        .catch(e => console.warn("Failed to load tendon plans", e));
      return () => {
        live = false;
      };
    }, [dataVersion, tick, reachedSince])
  );

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { ...state, reload };
};

/**
 * The finished sessions each plan counts from its load's first day, by exercise id: what
 * planStatus reads. Reads again when a plan's load or start day changes, and when the whole
 * database is replaced (a restore, dataVersion).
 */
export const usePlanSessions = (plans: LoadPlan[]) => {
  const { dataVersion } = useEvent();
  const [sessions, setSessions] = useState<Map<string, PlanSession[]>>(new Map());
  // A key of what the reads depend on, so a new Map of the same plans doesn't read again
  const key = JSON.stringify(plans.map(p => [p.exerciseId, p.loadSince]));
  useEffect(() => {
    let live = true;
    const wanted = JSON.parse(key) as [string, string][];
    Promise.all(wanted.map(([id, since]) => loadPlanSessions(id, since)))
      .then(lists => {
        if (live) setSessions(new Map(wanted.map(([id], i) => [id, lists[i]])));
      })
      .catch(e => console.warn("Failed to load tendon plan sessions", e));
    return () => {
      live = false;
    };
  }, [key, dataVersion]);
  return sessions;
};
