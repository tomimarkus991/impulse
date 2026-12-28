import { format } from "date-fns";
import React, { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { fromYmd } from "../../workout/guardrails/history";

const GREEN = "#30D158";
const AMBER = "#FF9F0A";
const PAST = "#636366";
const DOT = "#8e8e93";
const AXIS = "#8e8e93";
const AMBER_CHIP = "#3a2a12";
const HEIGHT = 156;
/** Room above the top step for the target's flag */
const TOP = 34;
const BOTTOM = 30;
const LABEL = 12;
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
  // One more step's time after the target, so the line reaches it, then runs flat under its flag
  const stepDays = climb.length > 1 ? days(climb[0].date, climb[1].date) : 7;
  const climbDays = Math.max(1, days(today.date, end.date) + stepDays);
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
  const bestText = bestKg != null ? `Best ever ${kgLabel(bestKg)}` : "";
  // The flag stands where the climb reaches the target: the last step's corner
  const fx = xClimb(end.date);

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
              {/* On a dark chip, so the climb's fill and lines don't run through it */}
              <Rect
                x={SIDE}
                y={bestY - 22}
                width={bestText.length * 7.4 + 12}
                height={19}
                rx={5}
                fill={AMBER_CHIP}
              />
              <SvgText x={SIDE + 6} y={bestY - 8} fill={AMBER} fontSize={13} fontWeight="600">
                {bestText}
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
          {/* The target's flag, its pole standing on the corner where the climb reaches it */}
          <G transform={`translate(${fx - 1}, ${y(end.kg) - 27})`}>
            <Path d="M1 0V26" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
            <Path d="M1 1H17L13 6.5L17 12H1Z" fill={GREEN} />
          </G>
          {before.length > 0 && (
            <SvgText x={SIDE} y={HEIGHT - 6} fill={AXIS} fontSize={LABEL}>
              {month(before[0].date)}
            </SvgText>
          )}
          <SvgText
            x={tx}
            y={HEIGHT - 6}
            fill="#fff"
            fontSize={LABEL}
            fontWeight="600"
            textAnchor={before.length ? "middle" : "start"}
          >
            Today
          </SvgText>
          {climb.length > 1 && (
            <SvgText
              x={Math.min(fx, ex - 12)}
              y={HEIGHT - 6}
              fill={AXIS}
              fontSize={LABEL}
              textAnchor="middle"
            >
              {month(end.date)}
            </SvgText>
          )}
        </Svg>
      )}
    </View>
  );
};
