import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { loadActivePlans, loadDismissals } from "../db/loadPlans";
import type { LoadPlan } from "../workout/loadPlan";
import { useEvent } from "./EventContext";

type Dismissals = Awaited<ReturnType<typeof loadDismissals>>;

/**
 * The active tendon plans by exercise id and the dismissed plan offers. Loads whenever the screen
 * gains focus, again when the whole database is replaced (a restore, dataVersion), and on
 * `reload` after a plan or offer changes.
 */
export const useLoadPlans = () => {
  const { dataVersion } = useEvent();
  const [state, setState] = useState<{
    plans: Map<string, LoadPlan>;
    dismissals: Dismissals;
  }>({ plans: new Map(), dismissals: new Map() });
  const [tick, setTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      Promise.all([loadActivePlans(), loadDismissals()])
        .then(([plans, dismissals]) => {
          if (live)
            setState({
              plans: new Map(plans.map(p => [p.exerciseId, p])),
              dismissals,
            });
        })
        .catch(e => console.warn("Failed to load tendon plans", e));
      return () => {
        live = false;
      };
    }, [dataVersion, tick])
  );

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { ...state, reload };
};
