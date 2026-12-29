import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const ON = "#0A84FF";

/** One segment, filling from the left when its question is reached. */
const Segment = ({ on }: { on: boolean }) => {
  const reduceMotion = useReducedMotion();
  const fill = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    const to = on ? 1 : 0;
    fill.value = reduceMotion
      ? to
      : withTiming(to, { duration: 320, easing: Easing.out(Easing.cubic) });
  }, [on, reduceMotion, fill]);
  const style = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View
      className="flex-1 h-1.5 rounded-full overflow-hidden"
      style={{ backgroundColor: "#3a3a39" }}
    >
      <Animated.View className="h-full rounded-full" style={[{ backgroundColor: ON }, style]} />
    </View>
  );
};

/** The questions' progress: a segment per question, filled up to the current one. */
export const StepBar = ({ at, of }: { at: number; of: number }) => (
  <View
    className="flex-row flex-1 gap-1.5"
    accessible
    accessibilityLabel={`Question ${at + 1} of ${of}`}
  >
    {Array.from({ length: of }, (_, i) => (
      <Segment key={i} on={i <= at} />
    ))}
  </View>
);
