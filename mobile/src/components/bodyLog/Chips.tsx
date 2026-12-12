import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

// A light fill (Unwell's teal) needs dark text, as the yellow calendar pill does
const onColor = (fill: string) => (fill === "#0A84FF" ? "#fff" : "#121212");

/** Pill chips, one or none picked: tapping the picked chip unpicks it */
export const Chips = <T extends string>({
  options,
  labels,
  value,
  onChange,
  color = "#0A84FF",
}: {
  options: readonly T[];
  labels: Record<T, string>;
  value: T | null;
  onChange: (v: T | null) => void;
  /** The picked chip's fill */
  color?: string;
}) => (
  <View className="flex-row flex-wrap gap-1.5">
    {options.map(o => {
      const on = o === value;
      return (
        <Pressable
          key={o}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
          onPress={() => onChange(on ? null : o)}
          className="rounded-full px-3 py-1.5"
          style={{ backgroundColor: on ? color : "#2c2c2b" }}
        >
          <P className="text-[14px]" style={{ color: on ? onColor(color) : "#E5E5E7" }}>
            {labels[o]}
          </P>
        </Pressable>
      );
    })}
  </View>
);
