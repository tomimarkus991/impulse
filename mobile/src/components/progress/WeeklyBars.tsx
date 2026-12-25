import { startOfWeek } from "date-fns";
import React from "react";
import { View } from "react-native";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";
import type { Metric } from "../../workout/progress/chart";
import { barsTitle, labelStep, weekLabels } from "../../workout/progress/sheetLabels";
import type { WeekBar } from "../../workout/progress/weeklyBars";
import { P } from "../P";
import { metricValueText } from "./TodayLine";

const HEIGHT = 140;
// Room above the bars for the tallest bar's value and the goal's label
const TOP = 30;
// Room under the bars for each week's date
const BOTTOM = 16;
const GAP = 4;
const MAX_BAR = 22;
const BLUE = "#0A84FF";
const GOAL_GREEN = "#30D158";
const ESTIMATE_TEXT = "#8ab8ff";
const LABEL_GREY = "#8e8e93";
const LABEL_SIZE = 10;
// A rough width per character of 10px Rubik, to tell when labels would overlap
const CHAR_PX = 5.8;

/**
 * A small bar chart for the workout's progress sheet: one bar per week with sessions, the newest
 * in full blue and the older ones lighter, so this week stands out. A title says what a bar is
 * ("Best set each week") with this week's value on its right; each bar has its value on top and
 * its Monday under it ("4 Dec", "now" for this week), every 2nd or 3rd when they'd overlap. With
 * `goal` (the top of the routine's rep range) a dashed green line marks it. With `estimate`, the
 * newest bar is today's estimate: dashed up to it and filled up to what's logged.
 */
export const WeeklyBars = ({
  bars,
  width,
  metric,
  goal,
  estimate,
}: {
  bars: WeekBar[];
  width: number;
  metric: Metric;
  goal?: number | null;
  /** The newest bar's logged value (null before the first set) and its label */
  estimate?: { done: number | null; label: string } | null;
}) => {
  if (width <= 0 || !bars.length) return null;
  const now = new Date();
  const values = bars.map(b => b.value);
  const hi = Math.max(...values, goal ?? -Infinity);
  const lo = Math.min(...values);
  // Counts and kg grow from zero. Band help is negative, so its bars grow from a bit below the
  // most help instead, or the lightest band would draw as the shortest bar
  const base = lo >= 0 ? 0 : lo - (hi - lo || 1) * 0.25;
  const span = hi - base || 1;
  const floor = HEIGHT - BOTTOM;
  const y = (v: number) => TOP + (floor - TOP) * (1 - (v - base) / span);
  const barWidth = Math.max(2, Math.min(MAX_BAR, (width - GAP * (bars.length - 1)) / bars.length));
  // Bars sit on the right, so the newest week is always in the same place
  const left = width - (barWidth * bars.length + GAP * (bars.length - 1));
  const rx = Math.min(4, barWidth / 2);

  const newest = bars[bars.length - 1];
  const newestIsNow =
    new Date(newest.weekStart).getTime() === startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const valueTexts = bars.map((b, i) =>
    i === bars.length - 1 && estimate
      ? estimate.done != null
        ? metricValueText(metric, estimate.done)
        : `≈ ${metricValueText(metric, b.value)}`
      : metricValueText(metric, b.value)
  );
  const widest = Math.max(6, ...valueTexts.map(t => t.length)) * CHAR_PX;
  // One step for values and dates, so a labelled bar has both
  const step = labelStep(barWidth + GAP, widest + 4);
  const dates = weekLabels(bars, now, step);
  // The labels centre on their bar, but stay inside the chart at its edges
  const labelX = (cx: number, text: string) => {
    const half = (text.length * CHAR_PX) / 2;
    return Math.min(width - half, Math.max(half, cx));
  };

  return (
    <View className="gap-2">
      <View className="flex-row items-baseline justify-between gap-3">
        <P className="text-[13px]" fontFamily="Rubik-Medium" style={{ color: "#e5e5e7" }}>
          {barsTitle(metric)}
        </P>
        {estimate ? (
          <P className="text-[12px]" fontFamily="Rubik-Medium" style={{ color: ESTIMATE_TEXT }}>
            {estimate.label}
          </P>
        ) : newestIsNow ? (
          <P className="text-[12px]" style={{ color: LABEL_GREY }}>
            {"this week "}
            <P fontFamily="Rubik-Medium" style={{ color: "#e5e5e7" }}>
              {metricValueText(metric, newest.value)}
            </P>
          </P>
        ) : null}
      </View>
      <Svg width={width} height={HEIGHT}>
        {bars.map((b, i) => {
          const top = y(b.value);
          const isNewest = i === bars.length - 1;
          const bx = left + i * (barWidth + GAP);
          const cx = bx + barWidth / 2;
          const date = dates[i];
          const labels = date != null && (
            <>
              <SvgText
                x={labelX(cx, valueTexts[i])}
                y={top - 4}
                textAnchor="middle"
                fill={isNewest ? "#ffffff" : LABEL_GREY}
                fontSize={LABEL_SIZE}
                fontFamily="Rubik-Medium"
              >
                {valueTexts[i]}
              </SvgText>
              <SvgText
                x={labelX(cx, date)}
                y={HEIGHT - 3}
                textAnchor="middle"
                fill={LABEL_GREY}
                fontSize={LABEL_SIZE}
                fontFamily="Rubik-Regular"
              >
                {date}
              </SvgText>
            </>
          );
          if (isNewest && estimate) {
            const doneTop = estimate.done == null ? null : y(estimate.done);
            return (
              <React.Fragment key={b.weekStart}>
                {doneTop != null && (
                  <Rect
                    x={bx}
                    y={doneTop}
                    width={barWidth}
                    height={Math.max(2, floor - doneTop)}
                    rx={rx}
                    fill={BLUE}
                  />
                )}
                {/* Inset by half the stroke, so the dashes sit inside the bar's own outline */}
                <Rect
                  x={bx + 0.75}
                  y={top + 0.75}
                  width={Math.max(1, barWidth - 1.5)}
                  height={Math.max(2, floor - top - 1.5)}
                  rx={rx}
                  fill="none"
                  stroke={BLUE}
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
                {labels}
              </React.Fragment>
            );
          }
          return (
            <React.Fragment key={b.weekStart}>
              <Rect
                x={bx}
                y={top}
                width={barWidth}
                // A zero week still shows a sliver, so it reads as a session rather than a gap
                height={Math.max(2, floor - top)}
                rx={rx}
                fill={BLUE}
                fillOpacity={isNewest ? 1 : 0.4}
              />
              {labels}
            </React.Fragment>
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
            <SvgText
              x={0}
              y={y(goal) - 4}
              fill={GOAL_GREEN}
              fontSize={11}
              fontFamily="Rubik-Medium"
            >
              {`goal ${goal}`}
            </SvgText>
          </>
        )}
      </Svg>
    </View>
  );
};
