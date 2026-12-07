import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { type Achievements, loadAchievements } from "../achievements/load";

/** Evaluates the badges whenever the screen gains focus; `reload` runs it again (after a goal edit). */
export const useAchievementsReload = () => {
  const [data, setData] = useState<Achievements | null>(null);
  // Only the newest load lands, and none after the screen loses focus
  const latest = useRef(0);
  const reload = useCallback(() => {
    const id = ++latest.current;
    loadAchievements()
      .then(d => id === latest.current && setData(d))
      .catch(e => console.warn("Achievements failed to load", e));
  }, []);
  useFocusEffect(
    useCallback(() => {
      reload();
      return () => {
        latest.current++;
      };
    }, [reload])
  );
  return { data, reload };
};

/** Evaluates the badges whenever the screen gains focus. */
export const useAchievements = () => useAchievementsReload().data;
