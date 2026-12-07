import React from "react";
import { P } from "../P";
import { Sheet } from "../ui/Sheet";
import { Group, Row } from "./ExerciseMenuSheet";

/** The warm-up box's ⋯: hide it for this workout, or stop suggesting warm-ups for the exercise. */
export const WarmupMenuSheet = ({
  name,
  planned,
  onNotToday,
  onTurnOff,
  onClose,
}: {
  name: string;
  /** ＋ was tapped, so "Not today" skips the warm-up sets left */
  planned: boolean;
  onNotToday: () => void;
  onTurnOff: () => void;
  onClose: () => void;
}) => (
  <Sheet visible onClose={onClose}>
    <P className="text-xl" fontFamily="Rubik-SemiBold">
      Warm-up
    </P>
    <Group>
      <Row
        icon="skip"
        label="Not today"
        description={planned ? "Skips the warm-up sets left" : "Hides the box for this workout"}
        onPress={onNotToday}
      />
      <Row
        icon="ban"
        label={`Turn off for ${name}`}
        description="Turn on again from the exercise's ⋯ menu"
        onPress={onTurnOff}
      />
    </Group>
  </Sheet>
);
