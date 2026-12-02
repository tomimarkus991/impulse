import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

const HOLD_DELAY = 400;
const REPEAT_EVERY = 80;

/**
 * Hold-to-repeat: fires once on press-in, then keeps firing while held.
 * `onStep` is read through a ref, so a held button steps from the latest value.
 */
export const useRepeatPress = (onStep: () => void) => {
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const tick = () => {
    step.current();
    timer.current = setTimeout(tick, REPEAT_EVERY);
  };
  const start = () => {
    stop();
    step.current();
    timer.current = setTimeout(tick, HOLD_DELAY);
  };
  useEffect(() => stop, []);
  return { onPressIn: start, onPressOut: stop };
};

/**
 * A rounded-square − / + button with a RealButton lip that sinks on press, and hold to repeat.
 * Static styles plus a pressed state (a function `style` lost its background on Android).
 */
export const StepButton = ({
  icon,
  label,
  onStep,
  size = 40,
  disabled,
}: {
  icon: "add" | "remove";
  label: string;
  onStep: () => void;
  size?: number;
  disabled?: boolean;
}) => {
  const [pressed, setPressed] = useState(false);
  const repeat = useRepeatPress(onStep);
  const lip = 4;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      onPressIn={() => {
        setPressed(true);
        repeat.onPressIn();
      }}
      onPressOut={() => {
        setPressed(false);
        repeat.onPressOut();
      }}
    >
      <View
        style={{
          width: size,
          height: size,
          // Square like the week arrows; a lip on a circle looks off
          borderRadius: Math.round(size * 0.28),
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#3a3a39",
          borderBottomWidth: pressed ? lip - 2 : lip,
          borderBottomColor: "#1f1f1e",
          transform: [{ translateY: pressed ? 2 : 0 }],
          opacity: disabled ? 0.4 : 1,
        }}
      >
        <Ionicons name={icon} size={size * 0.5} color="#fff" />
      </View>
    </Pressable>
  );
};
