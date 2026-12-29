import React from "react";
import { Pressable, View } from "react-native";
import { LEVEL_HINT, LEVEL_LABEL, LEVELS, type Level } from "../../settings/profile";
import { P } from "../P";
import { Icon } from "../ui/Icon";

/** The three levels as rows, the picked one ticked: the first-launch question and Settings' sheet. */
export const LevelOptions = ({
  value,
  onPick,
}: {
  value: Level | null;
  onPick: (level: Level) => void;
}) => (
  <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
    {LEVELS.map((l, i) => (
      <Pressable
        key={l}
        accessibilityRole="button"
        accessibilityLabel={`${LEVEL_LABEL[l]}. ${LEVEL_HINT[l]}`}
        accessibilityState={{ selected: value === l }}
        onPress={() => onPick(l)}
        className="flex-row items-center gap-3 px-4 py-3 min-h-[64px] active:opacity-70"
        style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
      >
        <View className="flex-1">
          <P className="text-[17px]" fontFamily="Rubik-Medium">
            {LEVEL_LABEL[l]}
          </P>
          <P className="text-[13px] text-[#8e8e93] mt-0.5">{LEVEL_HINT[l]}</P>
        </View>
        {value === l && <Icon name="check" size={18} color="#0A84FF" />}
      </Pressable>
    ))}
  </View>
);
