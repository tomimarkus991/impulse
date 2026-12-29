import { format } from "date-fns";
import { useFocusEffect } from "expo-router";
import { Storage } from "expo-sqlite/kv-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { loadFirstWorkout, loadNextNudge, loadWeekEmpty } from "../db/nextWorkout";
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
  /** Nothing finished yet, nothing running and nothing planned this week: the calendar's empty week card */
  empty: boolean;
  /** The empty week card's ready workout; null once anything is finished */
  first: NextWorkout | null;
  /** The Progress tab's dot: a nudge the tab hasn't been opened on today */
  dot: boolean;
  /** The Progress tab gained focus: the dot clears until tomorrow */
  markSeen: () => void;
};

type Loaded = Pick<NextNudge, "workout" | "empty" | "first">;

/**
 * The next-workout nudge at the tab bar, so the calendar banner, the empty week card and the
 * Progress dot show from any tab. Reloads when the tabs regain focus, the app returns from the
 * background or the goal or level changes; the cached loaders make an unchanged reload free.
 */
export const useNextNudge = (): NextNudge => {
  const [loaded, setLoaded] = useState<Loaded>({ workout: null, empty: false, first: null });
  const [seen, setSeen] = useState(readSeen);
  const goal = useTrainingGoal();
  const level = useLevel();
  const load = useCallback(() => {
    const now = new Date();
    const modes = modesOf(goal);
    Promise.all([
      loadNextNudge(now, modes, level),
      loadWeekEmpty(now),
      loadFirstWorkout(now, modes, level),
    ])
      .then(([workout, empty, first]) => setLoaded({ workout, empty, first }))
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
    () => ({ ...loaded, dot: !!loaded.workout && seen !== today(), markSeen }),
    [loaded, seen, markSeen]
  );
};

const NextNudgeContext = createContext<NextNudge | null>(null);
export const NextNudgeProvider = NextNudgeContext.Provider;
/** The tabs layout's nudge; null outside the tabs */
export const useNextNudgeContext = () => useContext(NextNudgeContext);
