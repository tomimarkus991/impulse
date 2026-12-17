import { format } from "date-fns";
import * as Haptics from "expo-haptics";
import React, { useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import type { SelectWeighIn } from "../../db/types";
import {
  availableWeightRanges,
  isWeeklyRange,
  WEIGHT_RANGES,
  weightAverageLine,
  weightRangeChange,
  weightRangeStart,
  weighInsInRange,
  type WeightRange,
} from "../../measure/chart";
import { changeColor, signed } from "../../measure/display";
import { isAfternoon } from "../../measure/rules";
import { getWeightRange, setWeightRange } from "../../settings/chartRange";
import { dateTicks, gridLines, nearestIndex } from "../../workout/progress/chart";
import { P } from "../P";

const BLUE = "#0A84FF";
const H = 170;
const TOP = 10;
const BOTTOM = 20;
const GUTTER = 30;
const SIDE = 6;
/** About the widest x-axis label, "Dec 2026" at 10 px */
const LABEL_W = 48;

/** The weight screen's top (spec 1.3): latest weight, change over the range, range row, chart */
export const WeightChart = ({
  weighIns,
  now,
  width,
}: {
  weighIns: SelectWeighIn[];
  now: Date;
  width: number;
}) => {
  const oldestFirst = useMemo(() => [...weighIns].reverse(), [weighIns]);
  const ranges = useMemo(() => availableWeightRanges(oldestFirst, now), [oldestFirst, now]);
  const [picked, setPicked] = useState<WeightRange>(getWeightRange);
  const range = ranges.includes(picked) ? picked : "All";
  const points = useMemo(() => weighInsInRange(oldestFirst, range, now), [oldestFirst, range, now]);
  const start = weightRangeStart(range, now) ?? (points[0] ? new Date(points[0].at) : now);
  const line = useMemo(
    () => weightAverageLine(oldestFirst, start, now, isWeeklyRange(range)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [oldestFirst, start.getTime(), now, range]
  );
  const [held, setHeld] = useState<number | null>(null);

  const latest = weighIns[0];
  const change = weightRangeChange(points);
  const t0 = start.getTime();
  const t1 = now.getTime();
  const values = [...points.map(p => p.kg), ...line.map(p => p.average)];
  const lo = Math.min(...values) - 0.5;
  const hi = Math.max(...values) + 0.5;
  const x = (t: number) =>
    t1 === t0 ? width / 2 : GUTTER + SIDE + ((t - t0) / (t1 - t0)) * (width - GUTTER - SIDE * 2);
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (H - BOTTOM - TOP);
  const xs = points.map(p => x(Date.parse(p.at)));

  const xsRef = useRef(xs);
  xsRef.current = xs;
  const heldRef = useRef<number | null>(null);
  const gesture = useMemo(() => {
    const snap = (fx: number) => {
      const k = nearestIndex(xsRef.current, fx);
      if (k < 0 || k === heldRef.current) return;
      heldRef.current = k;
      setHeld(k);
      Haptics.selectionAsync().catch(() => {});
    };
    return Gesture.Pan()
      .activateAfterLongPress(200)
      .runOnJS(true)
      .onStart(e => snap(e.x))
      .onUpdate(e => snap(e.x))
      .onFinalize(() => {
        heldRef.current = null;
        setHeld(null);
      });
  }, []);

  if (!latest) return <P className="px-1 text-[15px] text-[#a1a1a6]">No weigh-ins yet</P>;
  const h = held != null ? points[held] : null;

  return (
    <View>
      <View className="flex-row items-baseline gap-1.5 px-1">
        <P className="text-[34px]" fontFamily="Rubik-SemiBold">
          {(h ?? latest).kg.toFixed(1)}
        </P>
        <P className="text-[15px] text-[#a1a1a6]">kg</P>
        {h ? (
          <P className="text-[14px] ml-1.5 text-[#a1a1a6]">
            {`${format(new Date(h.at), "EEE d MMM yyyy · HH:mm")}${isAfternoon(h.at) ? " · afternoon" : ""}`}
          </P>
        ) : (
          change != null && (
            <P
              className="text-[14px] ml-1.5"
              fontFamily="Rubik-Medium"
              style={{ color: changeColor(change) }}
            >
              {`${signed(change)} kg since ${format(new Date(points[0].at), isWeeklyRange(range) ? "MMM yyyy" : "d MMM")}`}
            </P>
          )
        )}
      </View>
      <View className="flex-row gap-1 h-7 my-2">
        {WEIGHT_RANGES.map(r => {
          const enabled = ranges.includes(r);
          const on = r === range;
          return (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !enabled }}
              disabled={!enabled}
              onPress={() => {
                setPicked(r);
                setWeightRange(r);
              }}
              className="flex-1 items-center justify-center rounded-lg"
              style={{ backgroundColor: on ? "#3a3a39" : "#222221", opacity: enabled ? 1 : 0.35 }}
            >
              <P
                className="text-[13px]"
                fontFamily="Rubik-Medium"
                style={{ color: on ? "#FFFFFF" : "#a1a1a6" }}
              >
                {r}
              </P>
            </Pressable>
          );
        })}
      </View>
      {width > 0 && (
        <GestureDetector gesture={gesture}>
          <View>
            <Svg width={width} height={H}>
              {gridLines(lo, hi, false).map(v => (
                <React.Fragment key={v}>
                  <Line x1={GUTTER} x2={width} y1={y(v)} y2={y(v)} stroke="#2c2c2b" />
                  <SvgText x={0} y={y(v) + 4} fill="#6b6b6e" fontSize={10}>
                    {v}
                  </SvgText>
                </React.Fragment>
              ))}
              {points.map((p, i) => (
                <Circle
                  key={p.id}
                  cx={xs[i]}
                  cy={y(p.kg)}
                  r={i === held ? 4 : 1.8}
                  fill={BLUE}
                  opacity={i === held ? 1 : 0.7}
                />
              ))}
              {line.length > 1 && (
                <Polyline
                  points={line.map(p => `${x(p.day.getTime())},${y(p.average)}`).join(" ")}
                  fill="none"
                  stroke={BLUE}
                  strokeWidth={2.2}
                  strokeLinejoin="round"
                />
              )}
              {line.length > 0 && (
                <Circle
                  cx={x(line.at(-1)!.day.getTime())}
                  cy={y(line.at(-1)!.average)}
                  r={3.5}
                  fill={BLUE}
                />
              )}
              {(t1 > t0 ? dateTicks(t0, t1) : []).map(t => {
                // A label near the right edge ends there rather than running past it
                const edge = x(t.t) > width - LABEL_W;
                return (
                  <SvgText
                    key={t.t}
                    x={edge ? width : x(t.t)}
                    y={H - 4}
                    fill="#6b6b6e"
                    fontSize={10}
                    textAnchor={edge ? "end" : "start"}
                  >
                    {t.label}
                  </SvgText>
                );
              })}
            </Svg>
          </View>
        </GestureDetector>
      )}
      <P className="text-[12px] text-[#8e8e93] px-1 mt-1">
        ● weigh-in ━ 7-day average · hold to read a day
      </P>
    </View>
  );
};
