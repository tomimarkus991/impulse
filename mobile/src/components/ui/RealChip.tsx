import React from "react";
import { Pressable } from "react-native";
import { P } from "../P";
import { Lip } from "./Lip";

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
  >
    {({ pressed }) => (
      <Lip
        pressed={pressed}
        lip={4}
        sink={2}
        color={selected ? "#0A84FF" : "#3a3a39"}
        lipColor={selected ? "#0060c0" : "#1f1f1e"}
        radius={20}
        height={40}
        style={{
          shadowColor: selected ? "#0A84FF" : "#000",
          shadowOpacity: selected ? 0.55 : 0.4,
          shadowRadius: selected ? 10 : 5,
          shadowOffset: { width: 0, height: 3 },
          elevation: pressed ? 1 : 4,
        }}
        faceStyle={{ alignItems: "center", justifyContent: "center", paddingHorizontal: 16 }}
      >
        <P className="text-[14px] text-white">{label}</P>
      </Lip>
    )}
  </Pressable>
);
