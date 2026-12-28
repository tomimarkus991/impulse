import { format } from "date-fns";
import React, { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from "react-native-svg";
import { fromYmd } from "../../workout/guardrails/history";

const GREEN = "#30D158";
const AMBER = "#FF9F0A";
const PAST = "#636366";
const DOT = "#8e8e93";
const AXIS = "#636366";
const HEIGHT = 140;
const TOP = 26;
const BOTTOM = 26;
const SIDE = 8;
/** The past's share of the width when there is one; the climb gets the rest */
const PAST_SHARE = 0.4;

type Point = { date: string; kg: number };

/**
 * The setup sheet's graph: each past workout's heaviest kg (grey), the best ever (dashed), today's
 * load (a white dot) and the climb as steps up to the target's flag. The past and the climb each
 * get their own time scale, so a long past doesn't squeeze a short climb.
 */
export const PlanClimbChart = ({
  past,
  climb,
  bestKg,
  kgLabel,
}: {
  past: Point[];
  /** From planClimb: today first, the target last */
  climb: Point[];
  bestKg: number | null;
  /** "+12 kg" on a bodyweight move, "12 kg" on a weighted one */
  kgLabel: (kg: number) => string;
}) => {
  const [width, setWidth] = useState(0);
  const today = climb[0];
  const end = climb.at(-1) ?? today;
  // A past set on today is today's dot
  const before = past.filter(p => p.date < today.date);
  const kgs = [
    ...before.map(p => p.kg),
    ...climb.map(p => p.kg),
    ...(bestKg != null ? [bestKg] : []),
  ];
  const lo = Math.min(...kgs);
  const hi = Math.max(...kgs);
  const span = hi - lo || 1;
  const y = (kg: number) => TOP + (1 - (kg - lo) / span) * (HEIGHT - TOP - BOTTOM);

  const inner = Math.max(0, width - SIDE * 2);
  const split = SIDE + (before.length ? inner * PAST_SHARE : 0);
  const days = (a: string, b: string) => (fromYmd(b).getTime() - fromYmd(a).getTime()) / 864e5;
  const pastDays = before.length ? Math.max(1, days(before[0].date, today.date)) : 1;
  const climbDays = Math.max(1, days(today.date, end.date));
  const xPast = (d: string) => SIDE + (1 - days(d, today.date) / pastDays) * (split - SIDE);
  const xClimb = (d: string) => split + (days(today.date, d) / climbDays) * (SIDE + inner - split);

  // The climb as stairs: flat to the next step's day, then up
  let stairs = `M${xClimb(today.date)} ${y(today.kg)}`;
  climb.slice(1).forEach((p, i) => {
    stairs += ` H${xClimb(p.date)} V${y(p.kg)}`;
    if (i === climb.length - 2) stairs += ` H${SIDE + inner}`;
  });
  if (climb.length === 1) stairs += ` H${SIDE + inner}`;
  const fill = `${stairs} V${HEIGHT - BOTTOM} H${xClimb(today.date)} Z`;

  const month = (d: string) => format(fromYmd(d), "MMM");
  const tx = xClimb(today.date);
  const ex = SIDE + inner;
  const bestY = bestKg != null ? y(bestKg) : null;

  return (
    <View style={{ height: HEIGHT }} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          {bestY != null && (
            <G>
              <Line
                x1={SIDE}
                x2={ex}
                y1={bestY}
                y2={bestY}
                stroke={AMBER}
                strokeWidth={1.2}
                strokeDasharray="3 4"
              />
              <SvgText x={SIDE + 2} y={bestY - 5} fill={AMBER} fontSize={10}>
                {`best ever ${kgLabel(bestKg!)}`}
              </SvgText>
            </G>
          )}
          {before.length > 0 && (
            <G>
              <Polyline
                points={[...before, today].map(p => `${xPast(p.date)},${y(p.kg)}`).join(" ")}
                fill="none"
                stroke={PAST}
                strokeWidth={2}
              />
              {before.map((p, i) => (
                <Circle key={i} cx={xPast(p.date)} cy={y(p.kg)} r={2.5} fill={DOT} />
              ))}
            </G>
          )}
          <Path d={fill} fill={GREEN} opacity={0.1} />
          <Path d={stairs} fill="none" stroke={GREEN} strokeWidth={3} strokeLinejoin="round" />
          <Circle cx={tx} cy={y(today.kg)} r={5} fill="#fff" />
          {/* The target's flag on the last step */}
          <G transform={`translate(${ex - 12}, ${y(end.kg) - 22})`}>
            <Path d="M2 0V20" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
            <Path d="M2 1H14L11 5L14 9H2Z" fill={GREEN} />
          </G>
          {before.length > 0 && (
            <SvgText x={SIDE} y={HEIGHT - 6} fill={AXIS} fontSize={10}>
              {month(before[0].date)}
            </SvgText>
          )}
          <SvgText
            x={tx}
            y={HEIGHT - 6}
            fill="#fff"
            fontSize={10}
            textAnchor={before.length ? "middle" : "start"}
          >
            Today
          </SvgText>
          {climb.length > 1 && (
            <SvgText x={ex} y={HEIGHT - 6} fill={AXIS} fontSize={10} textAnchor="end">
              {month(end.date)}
            </SvgText>
          )}
        </Svg>
      )}
    </View>
  );
};
