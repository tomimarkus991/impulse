import { router } from "expo-router";
import React from "react";
import { SelectEvent } from "../../../db/types";
import { getWorkoutForEvent } from "../../../db/workoutSession";
import { useEvent } from "../../../hooks/EventContext";
import { RealButton } from "../../ui/RealButton";

/**
 * "Start" / "Resume" pill for an event card. Start opens the event pop-up (`onStart`), so the
 * routine can be skimmed before its "Start workout"; Resume goes straight back to the session.
 */
export const StartEventWorkoutButton = ({
  event,
  onStart,
}: {
  event: SelectEvent;
  onStart: () => void;
}) => {
  const { workoutStatus } = useEvent();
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
      onPress={onStart}
    />
  );
};
