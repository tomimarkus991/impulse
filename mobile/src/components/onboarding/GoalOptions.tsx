import React from "react";
import { Pressable, View } from "react-native";
import type { GoalPick } from "../../onboarding/flow";
import { GOALS } from "../../workout/progress/patternModes";
import { P } from "../P";
import { Icon } from "../ui/Icon";

// The Progress tab goal sheet's goals without Custom, whose switches don't fit a first question
const CHOICES = GOALS.flatMap(g =>
  g.id === "custom" ? [] : [{ id: g.id as GoalPick, label: g.label }]
);

/** The goal question's rows, several at once (flow.ts's toggleGoalPick decides what clears what). */
export const GoalOptions = ({
  picked,
  onToggle,
}: {
  picked: GoalPick[];
  onToggle: (goal: GoalPick) => void;
}) => (
  <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
    {CHOICES.map((g, i) => {
      const on = picked.includes(g.id);
      return (
        <Pressable
          key={g.id}
          accessibilityRole="button"
          accessibilityLabel={g.label}
          accessibilityState={{ selected: on }}
          onPress={() => onToggle(g.id)}
          className="flex-row items-center gap-3 px-4 min-h-[56px] active:opacity-70"
          style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
        >
          <P className="flex-1 text-[17px]">{g.label}</P>
          {on && <Icon name="check" size={18} color="#0A84FF" />}
        </Pressable>
      );
    })}
  </View>
);
