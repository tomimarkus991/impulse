import React from "react";
import { Pressable } from "react-native";
import { P } from "../P";

/**
 * A small pressable pill (design-library RealButton feel): solid colour with a darker 4px
 * bottom lip. Pressing sinks it 2px and thins the lip, so it feels physically pushed.
 * Selected chips turn primary and glow in their own colour.
 */
export const RealChip = ({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ selected: !!selected }}
    onPress={onPress}
    className="px-4 h-10 items-center justify-center rounded-full"
    style={({ pressed }) => ({
      backgroundColor: selected ? "#0A84FF" : "#3a3a39",
      borderBottomWidth: pressed ? 2 : 4,
      borderBottomColor: selected ? "#0060c0" : "#1f1f1e",
      transform: [{ translateY: pressed ? 2 : 0 }],
      shadowColor: selected ? "#0A84FF" : "#000",
      shadowOpacity: selected ? 0.55 : 0.4,
      shadowRadius: selected ? 10 : 5,
      shadowOffset: { width: 0, height: 3 },
      elevation: pressed ? 1 : 4,
    })}
  >
    <P className="text-[14px] text-white">{label}</P>
  </Pressable>
);
