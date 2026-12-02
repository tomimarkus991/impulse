import React, { useEffect, useRef } from "react";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const SPREAD = 8;

/**
 * Select ring: a ring that spreads 8px out from an item and fades when it becomes selected
 * (as the service-permission admin's filter chips do). Render it as the first child of a
 * non-clipping wrapper around the item; it plays on select only, not on mount or deselect.
 */
export const SelectRing = ({
  selected,
  color,
  radius,
}: {
  selected: boolean;
  color: string;
  /** the item's corner radius; the ring grows it by the spread */
  radius: number;
}) => {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);
  const wasSelected = useRef(selected);
  useEffect(() => {
    if (selected && !wasSelected.current && !reduceMotion) {
      pulse.value = 0;
      pulse.value = withTiming(1, { duration: 450, easing: Easing.out(Easing.ease) });
    }
    wasSelected.current = selected;
  }, [selected, reduceMotion, pulse]);

  const ringStyle = useAnimatedStyle(() => {
    const spread = SPREAD * pulse.value;
    return {
      top: -spread,
      left: -spread,
      right: -spread,
      bottom: -spread,
      borderWidth: spread,
      borderRadius: radius + spread,
      opacity: pulse.value === 0 ? 0 : 0.45 * (1 - pulse.value),
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", borderColor: color }, ringStyle]}
    />
  );
};
