import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

/**
 * A progress ring drawn without SVG: a pie built from two half-discs, each clipped to one half
 * of the circle and rotated into view, with a disc in `inner` covering the middle. Fills
 * clockwise from 12 o'clock and glides to each new `fraction`.
 */
export const GlowRing = ({
  size,
  stroke,
  fraction,
  color,
  track = "rgba(255,255,255,0.12)",
  inner,
  linear,
  children,
}: {
  size: number;
  stroke: number;
  /** 0 = empty, 1 = full */
  fraction: number;
  color: string;
  track?: string;
  /** Colour of the middle; the ring is what's left around it */
  inner: string;
  /** Move at a constant speed (a countdown ticking each second) instead of easing out */
  linear?: boolean;
  children?: React.ReactNode;
}) => {
  const reduceMotion = useReducedMotion();
  const target = Math.min(1, Math.max(0, fraction)) * 360;
  const angle = useSharedValue(target);
  useEffect(() => {
    angle.value = reduceMotion
      ? target
      : withTiming(
          target,
          linear
            ? { duration: 1000, easing: Easing.linear }
            : { duration: 500, easing: Easing.out(Easing.cubic) }
        );
  }, [target, linear, reduceMotion, angle]);

  // The right half shows 0–180°, the left half 180–360°
  const right = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.min(angle.value, 180)}deg` }],
  }));
  const left = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.max(0, angle.value - 180)}deg` }],
  }));

  const half = size / 2;
  const disc = { position: "absolute" as const, width: size, height: size };
  const halfDisc = (side: "left" | "right") => ({
    position: "absolute" as const,
    top: 0,
    [side]: 0,
    width: half,
    height: size,
    backgroundColor: color,
    ...(side === "left"
      ? { borderTopLeftRadius: half, borderBottomLeftRadius: half }
      : { borderTopRightRadius: half, borderBottomRightRadius: half }),
  });

  return (
    <View
      style={{ width: size, height: size, borderRadius: half, backgroundColor: track }}
      pointerEvents="none"
    >
      {/* Right clip: the left half-disc swings in clockwise from the top */}
      <View
        style={{ position: "absolute", left: half, width: half, height: size, overflow: "hidden" }}
      >
        <Animated.View style={[disc, { left: -half }, right]}>
          <View style={halfDisc("left")} />
        </Animated.View>
      </View>
      {/* Left clip: the right half-disc takes over past 180° */}
      <View
        style={{ position: "absolute", left: 0, width: half, height: size, overflow: "hidden" }}
      >
        <Animated.View style={[disc, { left: 0 }, left]}>
          <View style={halfDisc("right")} />
        </Animated.View>
      </View>
      <View
        style={{
          position: "absolute",
          left: stroke,
          top: stroke,
          width: size - stroke * 2,
          height: size - stroke * 2,
          borderRadius: half - stroke,
          backgroundColor: inner,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {children}
      </View>
    </View>
  );
};
