import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  loadGuardrailActions,
  loadGuardrailPain,
  loadTemplateExerciseIds,
  loadWarmupLastDone,
} from "../db/guardrails";
import {
  cachedEquipment,
  cachedExercises,
  cachedIllness,
  cachedProgressSets,
} from "../db/historyCache";
import { loadSiteEntries } from "../db/measurements";
import type { ExerciseKind, LoadStyle } from "../db/types";
import { allWarnings, watchList } from "../workout/guardrails/index";
import type { GuardrailAction, GuardrailInput } from "../workout/guardrails/types";
import type { ProgressExercise } from "../workout/progress/types";

type Raw = {
  input: GuardrailInput;
  actions: GuardrailAction[];
  bandNames: Map<string, string>;
};

/**
 * Loads the guardrails' history and the user's actions whenever the screen gains focus, and
 * returns the warnings to show with their fixes' states (spec 1.1). With `enabled` false nothing
 * loads and `data` stays null (a finished workout has no start cards).
 */
export const useGuardrails = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const [raw, setRaw] = useState<Raw | null>(null);
  const [tick, setTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let live = true;
      Promise.all([
        cachedProgressSets(),
        cachedExercises(),
        cachedIllness(),
        loadGuardrailPain(),
        loadGuardrailActions(),
        cachedEquipment(),
        loadWarmupLastDone(),
        loadTemplateExerciseIds(),
      ]).then(([sets, exercises, outcomes, pain, actions, equipment, warmupLast, inTemplates]) => {
        if (!live) return;
        setRaw({
          input: {
            sets,
            exercises: new Map(
              exercises.map((e): [string, ProgressExercise] => [
                e.id,
                {
                  id: e.id,
                  name: e.name,
                  pattern: e.pattern,
                  kind: e.kind as ExerciseKind,
                  perSide: e.perSide,
                  loadStyle: e.loadStyle as LoadStyle,
                  image: e.image,
                  progressions: e.progressions,
                  archived: e.archived,
                },
              ])
            ),
            outcomes,
            pain,
            now: new Date(),
            warmupLast,
            inTemplates,
            // Sync, and small: one row per site and side per session
            measurements: loadSiteEntries(),
          },
          actions,
          bandNames: new Map(equipment.map(b => [b.id, b.name])),
        });
      });
      return () => {
        live = false;
      };
    }, [tick, enabled])
  );

  const computed = useMemo(() => {
    if (!raw) return null;
    const watched = watchList(allWarnings(raw.input), raw.actions, raw.input.now);
    const names = new Map([...raw.input.exercises.values()].map(e => [e.id, e.name]));
    return { ...raw, watched, names };
  }, [raw]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { data: computed, reload };
};
