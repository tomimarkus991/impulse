import React from "react";
import Animated, { useAnimatedProps, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Line } from "react-native-svg";
import { useLiveProgress } from "./useLiveProgress";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * One arc of the ring, from `from` (0–1, from the top, clockwise) to the gliding `progress`,
 * capped at `to`. Drawn as one dash the ring's length long, pushed back by the part not filled yet.
 */
const Arc = ({
  c,
  r,
  stroke,
  color,
  from,
  to,
  progress,
}: {
  c: number;
  r: number;
  stroke: number;
  color: string;
  from: number;
  to: number;
  progress: SharedValue<number>;
}) => {
  const length = 2 * Math.PI * r;
  const props = useAnimatedProps(() => {
    const filled = Math.min(to, Math.max(from, progress.value)) - from;
    return { strokeDashoffset: length - filled * length };
  });
  return (
    <AnimatedCircle
      cx={c}
      cy={c}
      r={r}
      stroke={color}
      strokeWidth={stroke}
      fill="none"
      strokeLinecap="butt"
      strokeDasharray={`${length} ${length}`}
      animatedProps={props}
      // Starts at `from`, measured from the top, clockwise
      transform={`rotate(${-90 + from * 360} ${c} ${c})`}
    />
  );
};

/**
 * The ring around the player's picture: how much of the step has run, from the top, clockwise. A
 * per-side step (`split`, where the halves meet, 0–1) fills the left half in `color` and the right
 * half in `rightColor`, with a tick at the switch. The fill moves on by itself between the timer's
 * ticks (`at`, `rate`, `cap`: see useLiveProgress) and snaps back when a step starts over.
 */
export const ProgressRing = ({
  size,
  stroke,
  progress,
  at,
  rate,
  cap,
  split,
  color,
  rightColor,
}: {
  size: number;
  stroke: number;
  /** 0–1 */
  progress: number;
  /** When `progress` was read (ms since epoch) */
  at: number;
  /** Fill per second while the clock runs */
  rate: number;
  /** Where the fill stops until the next tick */
  cap: number;
  split: number | null;
  color: string;
  rightColor: string;
}) => {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const glide = useLiveProgress({
    value: Math.min(1, Math.max(0, progress)),
    at,
    rate,
    cap,
    snapBack: true,
  });
  // The tick at the switch, across the ring
  const angle = split != null ? split * 2 * Math.PI - Math.PI / 2 : 0;
  const inner = r - stroke / 2 - 3;
  const outer = r + stroke / 2 + 3;
  const arc = { c, r, stroke, progress: glide };
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Circle cx={c} cy={c} r={r} stroke="#2c2c2b" strokeWidth={stroke} fill="none" />
      {split == null ? (
        <Arc {...arc} color={color} from={0} to={1} />
      ) : (
        <>
          <Arc {...arc} color={color} from={0} to={split} />
          <Arc {...arc} color={rightColor} from={split} to={1} />
          <Line
            x1={c + inner * Math.cos(angle)}
            y1={c + inner * Math.sin(angle)}
            x2={c + outer * Math.cos(angle)}
            y2={c + outer * Math.sin(angle)}
            stroke="#ffffff"
            strokeWidth={3}
            strokeLinecap="round"
          />
        </>
      )}
    </Svg>
  );
};
