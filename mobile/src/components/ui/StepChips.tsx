import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

/**
 * A row of small chips picking how much − / + change a value by ("± 0.5", "± 15 s").
 * The picked chip is filled with `color`.
 */
export const StepChips = <T extends number>({
  steps,
  value,
  label,
  color,
  onChange,
}: {
  steps: readonly T[];
  value: number;
  /** The chip's text and spoken label for a step: "0.5 kg", "1 min" */
  label: (step: T) => string;
  color: string;
  onChange: (step: T) => void;
}) => (
  <View className="flex-row justify-center gap-1.5" accessibilityRole="radiogroup">
    {steps.map(n => {
      const on = n === value;
      return (
        <Pressable
          key={n}
          accessibilityRole="radio"
          accessibilityState={{ checked: on }}
          accessibilityLabel={`Step ${label(n)}`}
          onPress={() => onChange(n)}
          hitSlop={4}
          className="justify-center px-2.5 h-7 rounded-lg"
          style={{ backgroundColor: on ? color : "#3a3a39" }}
        >
          <P
            className="text-[12px]"
            fontFamily={on ? "Rubik-Bold" : "Rubik-Medium"}
            style={{ color: on ? "#002433" : "#a1a1a6" }}
          >
            ± {label(n)}
          </P>
        </Pressable>
      );
    })}
  </View>
);
