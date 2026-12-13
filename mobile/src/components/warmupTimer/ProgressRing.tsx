import React from "react";
import Svg, { Circle, Line } from "react-native-svg";

/**
 * The ring around the player's picture: how much of the step has run, from the top, clockwise. A
 * per-side step (`split`, where the halves meet, 0–1) fills the left half in `color` and the right
 * half in `rightColor`, with a tick at the switch.
 */
export const ProgressRing = ({
  size,
  stroke,
  progress,
  split,
  color,
  rightColor,
}: {
  size: number;
  stroke: number;
  /** 0–1 */
  progress: number;
  split: number | null;
  color: string;
  rightColor: string;
}) => {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const length = 2 * Math.PI * r;
  /** An arc from `from` to `to` (0–1 of the ring) */
  const arc = (from: number, to: number, stroke_: string) =>
    to > from ? (
      <Circle
        cx={c}
        cy={c}
        r={r}
        stroke={stroke_}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="butt"
        strokeDasharray={`${(to - from) * length} ${length}`}
        strokeDashoffset={-from * length}
        // From the top, clockwise
        transform={`rotate(-90 ${c} ${c})`}
      />
    ) : null;
  const p = Math.min(1, Math.max(0, progress));
  // The tick at the switch, across the ring
  const angle = split != null ? split * 2 * Math.PI - Math.PI / 2 : 0;
  const inner = r - stroke / 2 - 3;
  const outer = r + stroke / 2 + 3;
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Circle cx={c} cy={c} r={r} stroke="#2c2c2b" strokeWidth={stroke} fill="none" />
      {split == null ? (
        arc(0, p, color)
      ) : (
        <>
          {arc(0, Math.min(p, split), color)}
          {arc(split, p, rightColor)}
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
