import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { RealButton } from "../ui/RealButton";

const GREEN = "#30D158";

/** Room the dock takes at the bottom, so the list can scroll its last card above it. */
export const FINISH_DOCK_HEIGHT = 96;

/** A soft green halo behind the button that breathes; still when motion is reduced. */
const Glow = () => {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 800, easing: Easing.inOut(Easing.sin) })
      ),
      -1
    );
  }, [reduceMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.25 + t.value * 0.3,
    transform: [{ scaleX: 1.02 + t.value * 0.03 }, { scaleY: 1.1 + t.value * 0.2 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 20 },
        { backgroundColor: GREEN },
        style,
      ]}
    />
  );
};

/**
 * Slides up from the bottom (no bounce) once every exercise is done or skipped: a big glowing Finish
 * workout button. Pressing it asks first (the workout's own "Finish workout?").
 */
export const FinishDock = ({ bottom, onFinish }: { bottom: number; onFinish: () => void }) => (
  <Animated.View
    entering={SlideInDown.duration(280).easing(Easing.out(Easing.cubic))}
    exiting={SlideOutDown.duration(220)}
    className="absolute left-0 right-0 px-4 pt-3"
    style={{ bottom: 0, paddingBottom: bottom + 12 }}
    pointerEvents="box-none"
  >
    <View>
      <Glow />
      <RealButton
        title="Finish workout"
        icon="flag"
        color={GREEN}
        textColor="#06280f"
        onPress={onFinish}
      />
    </View>
  </Animated.View>
);
