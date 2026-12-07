import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { type Achievements, loadAchievements } from "../achievements/load";

/** Evaluates the badges whenever the screen gains focus; `reload` runs it again (after a goal edit). */
export const useAchievementsReload = () => {
  const [data, setData] = useState<Achievements | null>(null);
  const live = useRef(false);
  const reload = useCallback(() => {
    loadAchievements()
      .then(d => live.current && setData(d))
      .catch(e => console.warn("Achievements failed to load", e));
  }, []);
  useFocusEffect(
    useCallback(() => {
      live.current = true;
      reload();
      return () => {
        live.current = false;
      };
    }, [reload])
  );
  return { data, reload };
};

/** Evaluates the badges whenever the screen gains focus. */
export const useAchievements = () => useAchievementsReload().data;
