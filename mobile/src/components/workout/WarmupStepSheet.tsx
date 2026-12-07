import React from "react";
import { P } from "../P";
import { Sheet } from "../ui/Sheet";
import type { StepChoice } from "../../workout/warmup";
import { LevelTag } from "../exercises/LevelBars";
import { Group, Row } from "./ExerciseMenuSheet";

/** The step name on the warm-up box: the easier steps of the exercise's ladders, easiest first. */
export const WarmupStepSheet = ({
  name,
  current,
  choices,
  onPick,
  onClose,
}: {
  name: string;
  current: string;
  choices: StepChoice[];
  onPick: (step: StepChoice) => void;
  onClose: () => void;
}) => (
  <Sheet visible onClose={onClose}>
    <P className="text-xl" fontFamily="Rubik-SemiBold">
      Warm up for {name} on
    </P>
    <Group>
      {choices.map(c => (
        <Row
          key={c.id}
          icon={c.id === current ? "check" : "step"}
          label={c.name}
          right={<LevelTag level={c.level} />}
          onPress={() => onPick(c)}
        />
      ))}
    </Group>
  </Sheet>
);
