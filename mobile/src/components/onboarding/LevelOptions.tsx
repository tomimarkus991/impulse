import React from "react";
import { View } from "react-native";
import { LEVEL_HINT, LEVEL_LABEL, LEVELS, type Level } from "../../settings/profile";
import type { IconName } from "../ui/Icon";
import { OptionCard } from "./OptionCard";

const LOOK: Record<Level, { icon: IconName; color: string }> = {
  new: { icon: "levelLow", color: "#30D158" },
  some: { icon: "levelMid", color: "#0A84FF" },
  advanced: { icon: "levelHigh", color: "#BF5AF2" },
};

/** The three levels as cards, the picked one ticked: the first-launch question and Settings' sheet. */
export const LevelOptions = ({
  value,
  onPick,
}: {
  value: Level | null;
  onPick: (level: Level) => void;
}) => (
  <View className="gap-3">
    {LEVELS.map(l => (
      <OptionCard
        key={l}
        {...LOOK[l]}
        title={LEVEL_LABEL[l]}
        hint={LEVEL_HINT[l]}
        selected={value === l}
        onPress={() => onPick(l)}
      />
    ))}
  </View>
);
