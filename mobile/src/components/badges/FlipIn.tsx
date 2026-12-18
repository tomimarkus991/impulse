import * as Haptics from "expo-haptics";
import React, { useEffect } from "react";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

/** Spec 2.5: Expert, once, with one haptic; reduced motion keeps the haptic only. */
export const FlipIn = ({ flip, children }: { flip: boolean; children: React.ReactNode }) => {
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(flip && !reduceMotion ? 90 : 0);
  useEffect(() => {
    if (!flip) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (!reduceMotion)
      turn.value = withTiming(0, { duration: 650, easing: Easing.out(Easing.cubic) });
    // Once per card: the parent keys this by badge
  }, []);
  const style = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateY: `${turn.value}deg` }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
};
