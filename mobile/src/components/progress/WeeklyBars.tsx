import React from "react";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";
import type { WeekBar } from "../../workout/progress/weeklyBars";

const HEIGHT = 110;
// Room above the bars for the goal's label
const TOP = 16;
const GAP = 4;
const MAX_BAR = 22;
const BLUE = "#0A84FF";
const GOAL_GREEN = "#30D158";

/**
 * A small bar chart for the workout's progress sheet: one bar per week with sessions, the newest
 * in full blue and the older ones lighter, so this week stands out. With `goal` (the top of the
 * routine's rep range) a dashed green line marks it.
 */
export const WeeklyBars = ({
  bars,
  width,
  goal,
}: {
  bars: WeekBar[];
  width: number;
  goal?: number | null;
}) => {
  if (width <= 0 || !bars.length) return null;
  const values = bars.map(b => b.value);
  const hi = Math.max(...values, goal ?? -Infinity);
  const lo = Math.min(...values);
  // Counts and kg grow from zero. Band help is negative, so its bars grow from a bit below the
  // most help instead, or the lightest band would draw as the shortest bar
  const base = lo >= 0 ? 0 : lo - (hi - lo || 1) * 0.25;
  const span = hi - base || 1;
  const y = (v: number) => TOP + (HEIGHT - TOP) * (1 - (v - base) / span);
  const barWidth = Math.max(2, Math.min(MAX_BAR, (width - GAP * (bars.length - 1)) / bars.length));
  // Bars sit on the right, so the newest week is always in the same place
  const left = width - (barWidth * bars.length + GAP * (bars.length - 1));

  return (
    <Svg width={width} height={HEIGHT}>
      {bars.map((b, i) => {
        const top = y(b.value);
        const newest = i === bars.length - 1;
        return (
          <Rect
            key={b.weekStart}
            x={left + i * (barWidth + GAP)}
            y={top}
            width={barWidth}
            // A zero week still shows a sliver, so it reads as a session rather than a gap
            height={Math.max(2, HEIGHT - top)}
            rx={Math.min(4, barWidth / 2)}
            fill={BLUE}
            fillOpacity={newest ? 1 : 0.4}
          />
        );
      })}
      {goal != null && (
        <>
          <Line
            x1={0}
            y1={y(goal)}
            x2={width}
            y2={y(goal)}
            stroke={GOAL_GREEN}
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          <SvgText x={0} y={y(goal) - 4} fill={GOAL_GREEN} fontSize={11} fontFamily="Rubik-Medium">
            {`goal ${goal}`}
          </SvgText>
        </>
      )}
    </Svg>
  );
};
