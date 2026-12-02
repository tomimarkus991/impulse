import { router } from "expo-router";
import React, { useRef } from "react";
import { SelectEvent, SelectPreset } from "../../../db/types";
import { getWorkoutForEvent, startWorkout } from "../../../db/workoutSession";
import { useEvent } from "../../../hooks/EventContext";
import { RealButton } from "../../ui/RealButton";
import { ensureNoActiveWorkout } from "../../workout/useStartWorkout";

/**
 * "Start" / "Resume" pill for an event card. Start runs the same steps as the event pop-up's
 * "Start workout": check no other session runs, create the session, open it.
 */
export const StartEventWorkoutButton = ({
  event,
  preset,
}: {
  event: SelectEvent;
  preset: SelectPreset;
}) => {
  const { workoutStatus, reloadWorkoutStatus } = useEvent();
  // Guards a double tap: the first tap already created the session
  const started = useRef(false);
  const status = workoutStatus.get(event.id);

  if (status === "active") {
    return (
      <RealButton
        size="pillSm"
        title="Resume"
        color="#FFFFFF"
        textColor={event.color}
        onPress={async () => {
          const workout = await getWorkoutForEvent(event.id);
          if (workout) router.push(`/workout/${workout.id}`);
        }}
      />
    );
  }

  if (status) return null; // finished or cancelled

  return (
    <RealButton
      size="pillSm"
      title="Start"
      // White on the preset-coloured card, with the card's colour as the text
      color="#FFFFFF"
      textColor={event.color}
      onPress={async () => {
        if (started.current) return;
        started.current = true;
        if (!(await ensureNoActiveWorkout(reloadWorkoutStatus))) {
          started.current = false;
          return;
        }
        const id = startWorkout({ eventId: event.id, presetId: preset.id });
        reloadWorkoutStatus();
        router.push(`/workout/${id}`);
      }}
    />
  );
};
