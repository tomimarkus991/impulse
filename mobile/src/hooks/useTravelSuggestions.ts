import { useEffect, useState } from "react";
import { db } from "../../app/_layout";
import { cachedExercises } from "../db/historyCache";
import { templateItemsTable } from "../db/schema";
import { travelSuggestions, type TravelSuggestion } from "../workout/travelSuggestions";
import { useEvent } from "./EventContext";

/** Bodyweight presets (or exercises) to suggest on trip days; loaded only while `active`. */
export const useTravelSuggestions = (active: boolean) => {
  const { presets, dataVersion } = useEvent();
  const [suggestions, setSuggestions] = useState<TravelSuggestion[]>([]);

  useEffect(() => {
    if (!active) return;
    let live = true;
    Promise.all([
      db
        .select({
          presetId: templateItemsTable.presetId,
          exerciseId: templateItemsTable.exerciseId,
        })
        .from(templateItemsTable),
      cachedExercises(),
    ])
      .then(([items, exercises]) => {
        if (live) setSuggestions(travelSuggestions(presets, items, exercises));
      })
      .catch(e => console.warn("Failed to load travel suggestions", e));
    return () => {
      live = false;
    };
  }, [active, presets, dataVersion]);

  return suggestions;
};
