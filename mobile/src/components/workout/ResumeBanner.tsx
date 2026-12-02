import { useFocusEffect, router } from "expo-router";
import { format } from "date-fns";
import React, { useCallback, useState } from "react";
import { AppState, View } from "react-native";
import type { SelectWorkout } from "../../db/types";
import { getActiveWorkout } from "../../db/workoutSession";
import { useEvent } from "../../hooks/EventContext";
import { resumeState } from "../../workout/sessionResume";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

export const ResumeBanner = () => {
  const { presets, workoutStatus } = useEvent();
  const [active, setActive] = useState<SelectWorkout | null>(null);

  useFocusEffect(
    useCallback(() => {
      getActiveWorkout().then(setActive);
      const sub = AppState.addEventListener(
        "change",
        s => s === "active" && getActiveWorkout().then(setActive)
      );
      return () => sub.remove();
    }, [workoutStatus])
  );

  const state = resumeState(active, new Date());
  if (!active || !state) return null;
  const title = presets.find(p => p.id === active.presetId)?.title ?? "Workout";

  return (
    <View
      className="flex-row items-center gap-3 px-4 py-3 mx-3 mb-2 rounded-[18px]"
      style={{ backgroundColor: state.unfinished ? "#3a2a12" : "#1f2a3a" }}
    >
      <P className="flex-1 text-[15px]">
        {title} · {state.unfinished ? "unfinished" : `started ${format(active.startedAt, "HH:mm")}`}
      </P>
      <RealButton
        size="pillSm"
        title={state.unfinished ? "Open" : "Resume"}
        onPress={() => router.push(`/workout/${active.id}`)}
      />
    </View>
  );
};
