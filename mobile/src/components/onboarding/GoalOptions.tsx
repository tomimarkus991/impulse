import React from "react";
import { View } from "react-native";
import type { GoalPick } from "../../onboarding/flow";
import { GOALS } from "../../workout/progress/patternModes";
import type { IconName } from "../ui/Icon";
import { OptionCard } from "./OptionCard";

// Each card takes its icon's own hue; a hint says more where the label alone doesn't
const LOOK: Record<GoalPick, { icon: IconName; color: string; hint?: string }> = {
  balanced: { icon: "stats", color: "#30D158", hint: "Everything evenly, the best start" },
  hspu: { icon: "hand", color: "#30B0C7" },
  front_lever: { icon: "flag", color: "#FF453A" },
  pull_up: { icon: "bicep", color: "#FFC83D" },
  legs: { icon: "bolt", color: "#FF9F0A" },
  glutes: {
    icon: "glute",
    color: "#FF375F",
    hint: "Stronger glutes. Your Legs day gets beginner glute moves.",
  },
};

// The Progress tab goal sheet's goals without Custom, whose switches don't fit a first question
const CHOICES = GOALS.flatMap(g =>
  g.id === "custom" ? [] : [{ id: g.id as GoalPick, label: g.label }]
);

/** The goal question's cards, several at once (flow.ts's toggleGoalPick decides what clears what). */
export const GoalOptions = ({
  picked,
  onToggle,
}: {
  picked: GoalPick[];
  onToggle: (goal: GoalPick) => void;
}) => (
  <View className="gap-2.5">
    {CHOICES.map(g => (
      <OptionCard
        key={g.id}
        {...LOOK[g.id]}
        title={g.label}
        selected={picked.includes(g.id)}
        onPress={() => onToggle(g.id)}
      />
    ))}
  </View>
);
