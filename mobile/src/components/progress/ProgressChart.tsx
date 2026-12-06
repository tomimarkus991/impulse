import { format as formatDate } from "date-fns";
import React from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Text as SvgText } from "react-native-svg";
import { P } from "../P";

export type ChartPoint = { at: string; value: number; pr: boolean; flag: boolean };
export type IllnessStart = { at: string; status: "sick" | "injured" };

/** Room above the plot for illness labels and flags, and below it for the dates */
const TOP = 16;
const BOTTOM = 20;
/** Keeps the end dots inside the edges */
const SIDE = 6;
const FLAG = 26;
/** Width an illness label ("injured") needs to the right of its line */
const LABEL_ROOM = 48;

/** One exercise's sessions over time: a blue line, yellow PR dots, purple flags, red illness lines. */
export const ProgressChart = ({
  points,
  illness,
  width,
  height = 160,
  format,
  whole = false,
}: {
  points: ChartPoint[];
  illness: IllnessStart[];
  width: number;
  height?: number;
  format: (value: number) => string;
  /** Counts (reps, sets): the middle grid line sits on a whole number */
  whole?: boolean;
}) => {
  if (!points.length) {
    return (
      <View style={{ height }} className="items-center justify-center">
        <P className="text-[14px] text-[#8e8e93]">No sets for this yet</P>
      </View>
    );
  }
  if (width <= 0) return <View style={{ height }} />;

  const t0 = Date.parse(points[0].at);
  const t1 = Date.parse(points.at(-1)!.at);
  const values = points.map(p => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  // 10 % padding; a flat line gets room around it too
  const pad = (max - min) * 0.1 || Math.max(Math.abs(max) * 0.1, 1);
  const lo = min - pad;
  const hi = max + pad;
  const plotBottom = height - BOTTOM;

  const x = (t: number) => (t1 === t0 ? width / 2 : SIDE + ((t - t0) / (t1 - t0)) * (width - SIDE * 2));
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (plotBottom - TOP);

  const mid = whole ? Math.round((min + max) / 2) : (min + max) / 2;
  // Two counts a step apart have no whole number between them
  const grid = min === max ? [min] : mid === min || mid === max ? [max, min] : [max, mid, min];
  const dates =
    t1 === t0
      ? [{ t: t0, anchor: "middle" as const }]
      : [
          { t: t0, anchor: "start" as const },
          { t: (t0 + t1) / 2, anchor: "middle" as const },
          { t: t1, anchor: "end" as const },
        ];
  const lines = illness.filter(i => {
    const t = Date.parse(i.at);
    return t >= t0 && t <= t1 && t1 > t0;
  });
  const xy = points.map((p, i) => ({ ...p, i, cx: x(Date.parse(p.at)), cy: y(p.value) }));

  return (
    <Svg width={width} height={height}>
      {grid.map(v => (
        <React.Fragment key={v}>
          <Line x1={0} y1={y(v)} x2={width} y2={y(v)} stroke="#3a3a39" strokeWidth={1} />
          <SvgText x={0} y={y(v) - 4} fill="#6b6b6e" fontSize={10} fontFamily="Rubik-Regular">
            {format(v)}
          </SvgText>
        </React.Fragment>
      ))}
      {dates.map(d => (
        <SvgText
          key={d.anchor}
          x={d.anchor === "start" ? 0 : d.anchor === "end" ? width : width / 2}
          y={height - 4}
          textAnchor={d.anchor}
          fill="#6b6b6e"
          fontSize={10}
          fontFamily="Rubik-Regular"
        >
          {formatDate(new Date(d.t), "MMM yyyy")}
        </SvgText>
      ))}
      {lines.map((i, n) => {
        const lx = x(Date.parse(i.at));
        // Near the right edge the label goes on the line's left, so it isn't cut off
        const left = lx > width - LABEL_ROOM;
        return (
          <React.Fragment key={n}>
            <Line x1={lx} y1={TOP} x2={lx} y2={plotBottom} stroke="#FF453A" strokeDasharray="3 3" />
            <SvgText
              x={left ? lx - 4 : lx + 4}
              y={TOP - 4}
              textAnchor={left ? "end" : "start"}
              fill="#FF453A"
              fontSize={10}
              fontFamily="Rubik-Regular"
            >
              {i.status}
            </SvgText>
          </React.Fragment>
        );
      })}
      {xy.length > 1 && (
        <Polyline
          points={xy.map(p => `${p.cx},${p.cy}`).join(" ")}
          fill="none"
          stroke="#0A84FF"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
      {xy
        .filter(p => p.flag)
        .map(p => {
          const top = Math.max(p.cy - FLAG, 2);
          return (
            <React.Fragment key={`f${p.i}`}>
              <Line x1={p.cx} y1={top} x2={p.cx} y2={p.cy} stroke="#BF5AF2" strokeWidth={2} />
              <Path d={`M${p.cx} ${top} l10 4 l-10 4z`} fill="#BF5AF2" />
            </React.Fragment>
          );
        })}
      {xy.map(p =>
        p.pr ? (
          <Circle key={`p${p.i}`} cx={p.cx} cy={p.cy} r={4} fill="#FFD60A" />
        ) : xy.length === 1 ? (
          <Circle key={`p${p.i}`} cx={p.cx} cy={p.cy} r={4} fill="#0A84FF" />
        ) : null
      )}
    </Svg>
  );
};
