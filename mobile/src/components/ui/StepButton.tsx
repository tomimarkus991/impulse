import { Icon } from "./Icon";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Lip } from "./Lip";

const HOLD_DELAY = 400;
const REPEAT_EVERY = 80;

/**
 * Hold-to-repeat: a tap fires once on release, a hold keeps firing until let go.
 * Nothing fires on touch-down, so a finger that lands on the button to scroll the list
 * doesn't step it (the scroll cancels the press before release).
 * `onStep` is read through a ref, so a held button steps from the latest value.
 */
export const useRepeatPress = (onStep: () => void) => {
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A hold already stepped, so the release that ends it isn't also a tap
  const held = useRef(false);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const tick = () => {
    held.current = true;
    step.current();
    timer.current = setTimeout(tick, REPEAT_EVERY);
  };
  const start = () => {
    stop();
    held.current = false;
    timer.current = setTimeout(tick, HOLD_DELAY);
  };
  const tap = () => {
    if (!held.current) step.current();
    held.current = false;
  };
  useEffect(() => stop, []);
  return { onPressIn: start, onPressOut: stop, onPress: tap };
};

/**
 * A rounded-square − / + button with a RealButton lip that sinks on press: tap steps once on
 * release, hold repeats.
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
      onPress={repeat.onPress}
    >
      {/* Square like the week arrows; a lip on a circle looks off */}
      <Lip
        pressed={pressed}
        lip={lip}
        sink={2}
        color="#3a3a39"
        lipColor="#1f1f1e"
        radius={Math.round(size * 0.28)}
        height={size}
        width={size}
        style={{ opacity: disabled ? 0.4 : 1 }}
        faceStyle={{ alignItems: "center", justifyContent: "center" }}
      >
        <Icon name={icon} size={size * 0.5} color="#fff" />
      </Lip>
    </Pressable>
  );
};
