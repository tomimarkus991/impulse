import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import {
  hideWorkoutNotification,
  showPausedNotification,
  showRestNotification,
  showWorkoutNotification,
} from "../../../modules/workout-notification";
import type { SelectWorkout } from "../../db/types";
import { getActiveWorkout } from "../../db/workoutSession";
import { useEvent } from "../../hooks/EventContext";
import { Ongoing, ongoingFor } from "../../workout/ongoingNotification";
import { useRestTimer } from "../../workout/useRestTimer";

const apply = (o: Ongoing) => {
  if (o.kind === "hide") hideWorkoutNotification();
  else if (o.kind === "workout") showWorkoutNotification(o.title, o.startedAtMs, o.url);
  else if (o.kind === "paused") showPausedNotification(o.title, o.text, o.startedAtMs, o.url);
  else showRestNotification(o.title, o.body, o.endsAtMs, o.startedAtMs, o.url);
};

/**
 * Keeps the ongoing Android notification in step with the active workout: its clock, or the rest
 * countdown during rest. Android ticks the clock itself, so this only posts on changes.
 */
export const OngoingWorkoutNotification = () => {
  const { presets, workoutStatus } = useEvent();
  const [active, setActive] = useState<SelectWorkout | null>(null);
  const { timer } = useRestTimer();

  useEffect(() => {
    getActiveWorkout().then(setActive);
  }, [workoutStatus]);

  const title = presets.find(p => p.id === active?.presetId)?.title ?? "Workout";
  const url = active ? Linking.createURL(`/workout/${active.id}`) : "";
  const ongoing = ongoingFor(active, title, timer, url, Date.now());
  const key = JSON.stringify(ongoing);

  useEffect(() => {
    apply(ongoing);
    // Posts again on return to the app, e.g. after notifications were allowed in the settings
    const sub = AppState.addEventListener("change", s => s === "active" && apply(ongoing));
    return () => sub.remove();
    // `key` is the whole state, so a re-render with the same state doesn't post again
  }, [key]);

  return null;
};
