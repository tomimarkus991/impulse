import { format } from "date-fns";
import { useFocusEffect } from "expo-router";
import { Storage } from "expo-sqlite/kv-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { loadNextNudge } from "../db/nextWorkout";
import { useTrainingGoal } from "../settings/trainingGoal";
import { useLevel } from "../settings/profile";
import type { NextWorkout } from "../workout/progress/nextWorkout";
import { modesOf } from "../workout/progress/patternModes";

const SEEN = "progress.nextWorkoutSeenDay";
const today = () => format(new Date(), "yyyy-MM-dd");
const readSeen = () => {
  try {
    return Storage.getItemSync(SEEN);
  } catch {
    return null;
  }
};

export type NextNudge = {
  /** The suggested next workout on a free day, else null */
  workout: NextWorkout | null;
  /** The Progress tab's dot: a nudge the tab hasn't been opened on today */
  dot: boolean;
  /** The Progress tab gained focus: the dot clears until tomorrow */
  markSeen: () => void;
};

/**
 * The next-workout nudge at the tab bar, so the calendar banner and the Progress dot show from any
 * tab. Reloads when the tabs regain focus, the app returns from the background or the goal changes;
 * the cached loaders make an unchanged reload free.
 */
export const useNextNudge = (): NextNudge => {
  const [workout, setWorkout] = useState<NextWorkout | null>(null);
  const [seen, setSeen] = useState(readSeen);
  const goal = useTrainingGoal();
  const level = useLevel();
  const load = useCallback(() => {
    loadNextNudge(new Date(), modesOf(goal), level)
      .then(setWorkout)
      .catch(() => {});
  }, [goal, level]);

  useFocusEffect(load);
  useEffect(() => {
    const sub = AppState.addEventListener("change", s => s === "active" && load());
    return () => sub.remove();
  }, [load]);

  const markSeen = useCallback(() => {
    const day = today();
    try {
      Storage.setItemSync(SEEN, day);
    } catch {
      // Not saved: the dot may show once more
    }
    setSeen(day);
  }, []);

  return useMemo(
    () => ({ workout, dot: !!workout && seen !== today(), markSeen }),
    [workout, seen, markSeen]
  );
};

const NextNudgeContext = createContext<NextNudge | null>(null);
export const NextNudgeProvider = NextNudgeContext.Provider;
/** The tabs layout's nudge; null outside the tabs */
export const useNextNudgeContext = () => useContext(NextNudgeContext);
