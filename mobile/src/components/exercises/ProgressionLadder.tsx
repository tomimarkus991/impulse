import { Icon } from "../ui/Icon";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { SelectExercise } from "../../db/types";
import { P } from "../P";
import { LevelTag } from "./LevelBars";
import { exerciseInfo } from "../../db/exerciseInfo";

const CURRENT = "#0A84FF";
const NEXT = "#30D158";

/**
 * The steps toward a harder exercise, easiest first, with the goal at the bottom. The step being
 * looked at is marked "You're here" and the one after it "Next". Tapping a step picks it.
 */
export const ProgressionLadder = ({
  steps,
  index,
  onPick,
}: {
  steps: SelectExercise[];
  index: number;
  onPick: (exercise: SelectExercise) => void;
}) => (
  <View className="gap-1.5">
    {steps.map((step, i) => (
      <Step
        key={step.id}
        exercise={step}
        number={i + 1}
        goal={i === steps.length - 1}
        state={i === index ? "current" : i === index + 1 ? "next" : i < index ? "done" : "later"}
        onPress={() => onPick(step)}
      />
    ))}
  </View>
);

const Step = ({
  exercise,
  number,
  goal,
  state,
  onPress,
}: {
  exercise: SelectExercise;
  number: number;
  goal: boolean;
  state: "done" | "current" | "next" | "later";
  onPress: () => void;
}) => {
  const [pressed, setPressed] = useState(false);
  const current = state === "current";
  const accent = current ? CURRENT : state === "next" ? NEXT : null;
  const label = current ? "You're here" : state === "next" ? "Next" : goal ? "Goal" : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Step ${number}, ${exercise.name}${label ? `, ${label}` : ""}`}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      <View
        className="flex-row items-center gap-3 rounded-[14px] px-3 py-2.5"
        style={{
          backgroundColor: current ? "#0A84FF22" : pressed ? "#3a3a39" : "#262625",
          borderWidth: 1,
          borderColor: current ? "#0A84FF88" : "transparent",
          opacity: state === "done" ? 0.6 : 1,
        }}
      >
        <View
          className="h-7 w-7 items-center justify-center rounded-[8px]"
          style={{ backgroundColor: accent ?? "#3a3a39" }}
        >
          {state === "done" ? (
            <Icon name="check" size={16} color="#E5E5E7" />
          ) : goal ? (
            <Icon name="flag" size={14} color={accent ? "#fff" : "#E5E5E7"} />
          ) : (
            <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: "#fff" }}>
              {number}
            </P>
          )}
        </View>
        <View className="flex-1 items-start gap-1">
          <P className="text-[15px]" fontFamily="Rubik-Medium" numberOfLines={2}>
            {exercise.name}
          </P>
          <LevelTag level={exerciseInfo(exercise).level} />
        </View>
        {label && (
          <P
            className="text-[12px]"
            fontFamily="Rubik-Medium"
            style={{ color: accent ?? "#a1a1a6" }}
          >
            {label}
          </P>
        )}
      </View>
    </Pressable>
  );
};
