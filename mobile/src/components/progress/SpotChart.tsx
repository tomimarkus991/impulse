import { differenceInCalendarDays, format } from "date-fns";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";
import { chartStart, type SpotLog, type SpotPoint } from "../../workout/bodySpots";
import { HIGH } from "../../workout/guardrails/pain";
import { fromYmd } from "../../workout/guardrails/history";
import { painInfo } from "../../workout/pain";
import { P } from "../P";

export const OFF_BLUE = "#6fa0ff";
const GRID = "#3a3a39";
const AXIS = "#6b6b6e";

/** A bar from `base` up to `top` with rounded top corners and a flat end on the baseline */
export const barPath = (x: number, w: number, top: number, base: number, r: number) => {
  const rr = Math.min(r, w / 2, base - top);
  return [
    `M${x},${base}`,
    `L${x},${top + rr}`,
    `Q${x},${top} ${x + rr},${top}`,
    `L${x + w - rr},${top}`,
    `Q${x + w},${top} ${x + w},${top + rr}`,
    `L${x + w},${base}`,
    "Z",
  ].join(" ");
};

/** Room above the bars for an ongoing bar's score, and below them for the dates */
const TOP = 16;
const BOTTOM = 18;
const SIDE = 4;
const BAR = 8;
const HIT = 24;
const TIP_W = 170;

/**
 * A spot's last 8 weeks (spec 1.7): one bar per day it hurt, outlined while a log is still
 * there, a blue ring for feels off, and the guardrail's line at 6. Tapping a bar says what it was.
 */
export const SpotChart = ({
  points,
  logs,
  now,
  height = 120,
}: {
  points: SpotPoint[];
  /** spotLogs: the tooltip names the day's source from them */
  logs: SpotLog[];
  now: Date;
  height?: number;
}) => {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  // Starts earlier when an ongoing log is older than 8 weeks, so its bar stays on the chart
  const start = fromYmd(chartStart(points, now));
  const days = differenceInCalendarDays(now, start);
  const base = height - BOTTOM;
  const x = (date: string) =>
    SIDE +
    BAR / 2 +
    (differenceInCalendarDays(fromYmd(date), start) / days) * (width - SIDE * 2 - BAR);
  const y = (v: number) => base - (v / 10) * (base - TOP);

  const tip = (() => {
    const p = points.find(q => q.date === picked);
    if (!p) return null;
    // The day's highest-scored source, as its bar shows that score
    const log = logs
      .filter(l => l.date === p.date)
      .reduce<SpotLog | undefined>((t, l) => (!t || l.score > t.score ? l : t), undefined);
    const when = format(fromYmd(p.date), "d MMM");
    const text = p.off
      ? `${when} · Feels off`
      : `${when} · ${p.score}${log ? ` · ${log.line}` : ""}`;
    const left = Math.min(Math.max(x(p.date) - TIP_W / 2, 0), width - TIP_W);
    const top = Math.max((p.off ? base : y(p.score)) - 36, 0);
    return { text, left, top };
  })();

  return (
    <View>
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
        {width > 0 && (
          <>
            <Svg width={width} height={height}>
              <Line x1={0} y1={base} x2={width} y2={base} stroke={GRID} strokeWidth={1} />
              <Line
                x1={0}
                y1={y(HIGH)}
                x2={width}
                y2={y(HIGH)}
                stroke={GRID}
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <SvgText
                x={width}
                y={y(HIGH) - 4}
                textAnchor="end"
                fill={AXIS}
                fontSize={10}
                fontFamily="Rubik-Regular"
              >
                {`${HIGH} · warns`}
              </SvgText>
              {points.map(p => {
                const cx = x(p.date);
                if (p.off) {
                  return (
                    <Circle
                      key={p.date}
                      cx={cx}
                      cy={base - 4.75}
                      r={4}
                      fill="none"
                      stroke={OFF_BLUE}
                      strokeWidth={1.5}
                    />
                  );
                }
                const color = painInfo(p.score).color;
                const top = y(p.score);
                return p.ongoing ? (
                  <React.Fragment key={p.date}>
                    {/* Inset by half the stroke, so the outline sits where a filled bar would */}
                    <Path
                      d={barPath(cx - BAR / 2 + 1, BAR - 2, top + 1, base, 4)}
                      fill="none"
                      stroke={color}
                      strokeWidth={2}
                    />
                    <SvgText
                      x={cx}
                      y={top - 4}
                      textAnchor="middle"
                      fill="#E5E5E7"
                      fontSize={10}
                      fontFamily="Rubik-Medium"
                    >
                      {String(p.score)}
                    </SvgText>
                  </React.Fragment>
                ) : (
                  <Path key={p.date} d={barPath(cx - BAR / 2, BAR, top, base, 4)} fill={color} />
                );
              })}
              <SvgText x={0} y={height - 4} fill={AXIS} fontSize={10} fontFamily="Rubik-Regular">
                {format(start, "d MMM")}
              </SvgText>
              <SvgText
                x={width}
                y={height - 4}
                textAnchor="end"
                fill={AXIS}
                fontSize={10}
                fontFamily="Rubik-Regular"
              >
                Today
              </SvgText>
            </Svg>
            {points.map(p => (
              <Pressable
                key={p.date}
                accessibilityRole="button"
                accessibilityLabel={`${format(fromYmd(p.date), "d MMM")}, ${p.off ? "feels off" : `pain ${p.score}`}`}
                onPress={() => setPicked(picked === p.date ? null : p.date)}
                style={{
                  position: "absolute",
                  left: x(p.date) - HIT / 2,
                  top: 0,
                  width: HIT,
                  height: base,
                }}
              />
            ))}
            {tip && (
              <View
                pointerEvents="none"
                className="absolute rounded-lg bg-[#3a3a39] px-2 py-1"
                style={{ left: tip.left, top: tip.top, width: TIP_W }}
              >
                <P className="text-[12px]" numberOfLines={1}>
                  {tip.text}
                </P>
              </View>
            )}
          </>
        )}
      </View>
      <View className="mt-2 flex-row flex-wrap items-center">
        <P className="text-[12px] text-[#8e8e93]">Filled: pain, gone · Outlined: still there · </P>
        <View
          className="mr-1 size-2 rounded-full"
          style={{ borderWidth: 1.5, borderColor: OFF_BLUE }}
        />
        <P className="text-[12px] text-[#8e8e93]">feels off</P>
      </View>
    </View>
  );
};
