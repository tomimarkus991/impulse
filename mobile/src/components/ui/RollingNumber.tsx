import React, { ReactNode, useLayoutEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { rollDirection } from "./rollDirection";

const DURATION = 180;
const EASE = Easing.out(Easing.cubic);

/**
 * A number that rolls when it changes: the old value slides out and fades while the new one
 * slides in after it. Going up it rolls down, going down it rolls up. Fast enough for
 * hold-to-repeat; Reanimated skips it with Reduce Motion.
 */
export const RollingNumber = ({
  value,
  distance = 12,
  children,
}: {
  value: string;
  /** How far the numbers travel, in points (about a third of the line height). */
  distance?: number;
  children: (value: string) => ReactNode;
}) => {
  const [previous, setPrevious] = useState<string | null>(null);
  const last = useRef(value);
  const progress = useSharedValue(1);
  const dir = useSharedValue<1 | -1>(1);
  const done = () => setPrevious(null);

  // Before paint, so the new value never shows a frame in its final place
  useLayoutEffect(() => {
    if (last.current === value) return;
    dir.value = rollDirection(last.current, value);
    setPrevious(last.current);
    last.current = value;
    progress.value = 0;
    progress.value = withTiming(1, { duration: DURATION, easing: EASE }, finished => {
      if (finished) runOnJS(done)();
    });
  }, [value]);

  const incoming = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: -dir.value * distance * (1 - progress.value) }],
  }));
  const outgoing = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: dir.value * distance * progress.value }],
  }));

  return (
    <View>
      <Animated.View style={incoming}>{children(value)}</Animated.View>
      {previous != null && (
        // Keeps the box as wide as the old value while it rolls out: in the new value's narrower
        // box it wrapped ("6.5" → "7" dropped the ".5" onto a second line)
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ height: 0, overflow: "hidden", opacity: 0 }}
        >
          {children(previous)}
        </View>
      )}
      {previous != null && (
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[{ position: "absolute", left: 0, right: 0, top: 0 }, outgoing]}
        >
          {children(previous)}
        </Animated.View>
      )}
    </View>
  );
};

/**
 * For a typed number (a TextInput) that − / + also change: a short dip in the step's direction
 * instead of a roll, so editing by keyboard stays still.
 */
export const useStepNudge = (distance = 8) => {
  const offset = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }],
    opacity: 1 - Math.abs(offset.value) / (distance * 2),
  }));
  const nudge = (dir: 1 | -1) => {
    offset.value = -dir * distance;
    offset.value = withTiming(0, { duration: DURATION, easing: EASE });
  };
  return { style, nudge };
};
