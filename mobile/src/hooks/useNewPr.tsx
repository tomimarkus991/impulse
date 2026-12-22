import { useFocusEffect } from "expo-router";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import {
  cachedEquipment,
  cachedExercises,
  cachedFirstWorkoutAt,
  cachedProgressSets,
} from "../db/historyCache";
import {
  getPrCardDismissed,
  getPrSeenAt,
  setPrCardDismissed,
  setPrSeenAt,
} from "../settings/prSeen";
import { mainLifts } from "../workout/progress/mainLifts";
import { newPrState, type NewPrCardData } from "../workout/progress/newPr";
import { sharedRecords } from "../workout/progress/records";
import type { BandInfo, ProgressSet } from "../workout/progress/types";

type Raw = {
  sets: ProgressSet[];
  equipment: readonly BandInfo[];
  firstWorkoutAt: string | null;
  exercises: Awaited<ReturnType<typeof cachedExercises>>;
};

export type NewPr = {
  dot: boolean;
  card: NewPrCardData | null;
  /** The Progress tab gained focus: the dot clears */
  markSeen: () => void;
  dismiss: (workoutId: string) => void;
};

/**
 * The tab dot and New PR card state, at the tab bar so the dot shows from any tab (spec 2.2).
 * Reloads when the tabs regain focus (e.g. the workout screen closed) and when the app returns
 * from the background; the cached loaders make an unchanged reload free.
 */
export const useNewPr = (): NewPr => {
  const [raw, setRaw] = useState<Raw | null>(null);
  const [seenAt, setSeenAt] = useState(getPrSeenAt);
  const [dismissed, setDismissed] = useState(getPrCardDismissed);

  // What the last load got back: the same cached results mean nothing changed (as in useProgress)
  const last = useRef<unknown[]>([]);
  const load = useCallback(() => {
    Promise.all([
      cachedProgressSets(),
      cachedEquipment(),
      cachedFirstWorkoutAt(),
      cachedExercises(),
    ] as const)
      .then(loaded => {
        if (loaded.every((v, i) => v === last.current[i])) return;
        last.current = [...loaded];
        const [sets, equipment, firstWorkoutAt, exercises] = loaded;
        setRaw({
          sets,
          equipment,
          firstWorkoutAt,
          exercises,
        });
      })
      .catch(() => {});
  }, []);

  useFocusEffect(load);
  useEffect(() => {
    const sub = AppState.addEventListener("change", s => s === "active" && load());
    return () => sub.remove();
  }, [load]);

  // First run after the update: start counting from now, so old PRs don't light the dot
  useEffect(() => {
    if (seenAt != null) return;
    const now = new Date().toISOString();
    setPrSeenAt(now);
    setSeenAt(now);
  }, [seenAt]);

  // Only new data recomputes the records: seeing the tab or ✕ changes seenAt and dismissed alone
  const history = useMemo(
    () =>
      raw && {
        events: sharedRecords(raw.sets, raw.equipment, raw.firstWorkoutAt, raw.exercises).events,
        main: mainLifts(raw.sets),
      },
    [raw]
  );
  const state = useMemo(() => {
    if (!raw || !history) return { dot: false, card: null };
    return newPrState({ ...history, sets: raw.sets, seenAt, dismissed });
  }, [raw, history, seenAt, dismissed]);

  const markSeen = useCallback(() => {
    const now = new Date().toISOString();
    setPrSeenAt(now);
    setSeenAt(now);
  }, []);
  const dismiss = useCallback((workoutId: string) => {
    setPrCardDismissed(workoutId);
    setDismissed(workoutId);
  }, []);

  return { ...state, markSeen, dismiss };
};

const NewPrContext = createContext<NewPr | null>(null);
export const NewPrProvider = NewPrContext.Provider;
/** The tabs layout's New PR state; null outside the tabs */
export const useNewPrContext = () => useContext(NewPrContext);
