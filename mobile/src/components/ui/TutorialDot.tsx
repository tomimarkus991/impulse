import React, { useEffect } from "react";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const YELLOW = "#FFD60A";
const SIZE = 8;

/**
 * A small yellow dot that fades in and out slowly beside a control a new user should try once
 * (a tutorial dot, see TutorialDotId). Still when motion is reduced.
 */
export const TutorialDot = () => {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.sin) })
      ),
      -1
    );
  }, [reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: 1 - t.value * 0.8 }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        { width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: YELLOW },
        style,
      ]}
    />
  );
};
