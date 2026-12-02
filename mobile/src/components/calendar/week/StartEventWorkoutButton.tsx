import { router } from "expo-router";
import React, { useRef, useState } from "react";
import { SelectEvent, SelectPreset } from "../../../db/types";
import { getWorkoutForEvent, startWorkout } from "../../../db/workoutSession";
import { useEvent } from "../../../hooks/EventContext";
import { RealButton } from "../../ui/RealButton";
import { StartWorkoutSheet } from "../../workout/StartWorkoutSheet";
import { ensureNoActiveWorkout } from "../../workout/useStartWorkout";

/**
 * "Start" / "Resume" pill for an event card. Start runs the same steps as the event pop-up's
 * "Start workout": check no other session runs, ask bodyweight and label, create the session, open it.
 */
export const StartEventWorkoutButton = ({
  event,
  preset,
}: {
  event: SelectEvent;
  preset: SelectPreset;
}) => {
  const { workoutStatus, reloadWorkoutStatus } = useEvent();
  const [starting, setStarting] = useState(false);
  // Guards a double tap on the sheet's start button: the first tap already created the session
  const started = useRef(false);
  const status = workoutStatus.get(event.id);

  if (status === "active") {
    return (
      <RealButton
        size="pillSm"
        title="Resume"
        onPress={async () => {
          const workout = await getWorkoutForEvent(event.id);
          if (workout) router.push(`/workout/${workout.id}`);
        }}
      />
    );
  }

  if (status) return null; // finished or cancelled

  return (
    <>
      <RealButton
        size="pillSm"
        title="Start"
        onPress={async () => {
          if (await ensureNoActiveWorkout(reloadWorkoutStatus)) {
            started.current = false;
            setStarting(true);
          }
        }}
      />
      <StartWorkoutSheet
        presetId={preset.id}
        title={preset.title}
        visible={starting}
        onClose={() => setStarting(false)}
        onStart={values => {
          if (started.current) return;
          started.current = true;
          const id = startWorkout({ eventId: event.id, presetId: preset.id, ...values });
          setStarting(false);
          reloadWorkoutStatus();
          router.push(`/workout/${id}`);
        }}
      />
    </>
  );
};
