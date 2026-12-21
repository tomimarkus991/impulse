import React from "react";
import Animated, { useAnimatedProps } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { useLiveProgress } from "./useLiveProgress";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** The ring's colour by how much is left: light green, then yellow at half, then red near the end */
const PLENTY = "#4ADE80";
const HALF = "#F7B801";
const LOW = "#A30000";
const HALF_AT = 0.5;
const LOW_AT = 0.17;

/** The ring's colour with `left` (0–1) of the time to go; the colours switch, they don't blend */
export const ringColor = (left: number) => {
  "worklet";
  return left > HALF_AT ? PLENTY : left > LOW_AT ? HALF : LOW;
};

/**
 * The ring around the player's picture: the time left, drained from full. It starts as a whole
 * ring and its end draws back to the top as the part runs, light green while more than half is left,
 * yellow after, red near the end. A per-side step runs one ring per side. It moves by itself
 * between the timer's ticks (`at`, `rate`: see useLiveProgress) and fills up again when a step or
 * side starts over.
 */
export const ProgressRing = ({
  size,
  stroke,
  progress,
  at,
  rate,
}: {
  size: number;
  stroke: number;
  /** How much of the part has run, 0–1 */
  progress: number;
  /** When `progress` was read (ms since epoch) */
  at: number;
  /** Run per second while the clock runs */
  rate: number;
}) => {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const length = 2 * Math.PI * r;
  const ran = useLiveProgress({
    value: Math.min(1, Math.max(0, progress)),
    at,
    rate,
    snapBack: true,
  });
  const props = useAnimatedProps(() => ({
    strokeDashoffset: ran.value * length,
    stroke: ringColor(1 - ran.value),
  }));
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Circle cx={c} cy={c} r={r} stroke="#2c2c2b" strokeWidth={stroke} fill="none" />
      <AnimatedCircle
        cx={c}
        cy={c}
        r={r}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="butt"
        strokeDasharray={`${length} ${length}`}
        animatedProps={props}
        // From the top, clockwise
        transform={`rotate(-90 ${c} ${c})`}
      />
    </Svg>
  );
};
