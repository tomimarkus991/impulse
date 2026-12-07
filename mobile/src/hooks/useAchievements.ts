import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { type Achievements, loadAchievements } from "../achievements/load";

/** Evaluates the badges whenever the screen gains focus. */
export const useAchievements = () => {
  const [data, setData] = useState<Achievements | null>(null);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadAchievements()
        .then(d => live && setData(d))
        .catch(e => console.warn("Achievements failed to load", e));
      return () => {
        live = false;
      };
    }, [])
  );
  return data;
};
