import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Line, Rect } from "react-native-svg";
import { loadTimeOffLogs, onBodyLogChange } from "../../db/bodyLog";
import { loadIllness } from "../../db/progressHistory";
import {
  bandOpacity,
  bodyLogRuns,
  isTickBand,
  timeOffBands,
  type TimeOffBand,
  type TimeOffRun,
} from "../../measure/chart";
import { illnessStarts } from "../../workout/progress/chart";
import { P } from "../P";

export const SICK = "#FF9F0A";
export const INJURED = "#FF453A";
/** Short pain or feels off from the body log */
export const PAIN = "#FF6FB5";
/** Readout text for a held band: lighter than the band colours so it reads on black */
const SICK_TEXT = "#FFB340";
const INJURED_TEXT = "#FF6961";

export const bandColor = (b: TimeOffBand) => (b.pain ? PAIN : b.injured ? INJURED : SICK);
export const bandTextColor = (b: TimeOffBand) =>
  b.pain ? PAIN : b.injured ? INJURED_TEXT : SICK_TEXT;

/** A tick is this tall on the bottom edge, and this wide */
const TICK_H = 6;
const TICK_W = 3;

/** A band placed on a chart: its left edge, width and middle in px */
export type PlacedBand = { lx: number; w: number; mid: number; band: TimeOffBand };

/**
 * The runs' bands that fall inside t0–t1, placed with the chart's x scale and clipped to the span.
 */
export const placeBands = (
  runs: TimeOffRun[],
  t0: number,
  t1: number,
  x: (t: number) => number
): PlacedBand[] =>
  t1 > t0
    ? timeOffBands(runs)
        .filter(b => b.from.getTime() <= t1 && b.to.getTime() >= t0)
        .map(b => {
          const lx = x(Math.max(b.from.getTime(), t0));
          const w = Math.max(x(Math.min(b.to.getTime(), t1)) - lx, 2);
          return { lx, w, mid: lx + w / 2, band: b };
        })
    : [];

/**
 * Sick, injured and pain marks under a chart's line: a band over three days or more, stronger the
 * longer it lasts, and a small tick on the bottom edge for one or two days, so a short niggle
 * doesn't look as heavy as a week off. The held one is lit up with a line through its middle.
 */
export const TimeOffMarks = ({
  bands,
  top,
  bottom,
  held,
}: {
  bands: PlacedBand[];
  top: number;
  bottom: number;
  /** Index into bands of the one a finger holds */
  held?: number | null;
}) => (
  <>
    {bands.map((b, n) => {
      const on = held === n;
      const color = bandColor(b.band);
      return (
        <React.Fragment key={n}>
          {isTickBand(b.band) ? (
            <Rect
              x={b.mid - TICK_W / 2}
              y={bottom - TICK_H}
              width={TICK_W}
              height={TICK_H}
              rx={TICK_W / 2}
              fill={color}
              opacity={on ? 1 : 0.85}
            />
          ) : (
            <Rect
              x={b.lx}
              y={top}
              width={b.w}
              height={bottom - top}
              fill={color}
              fillOpacity={on ? 0.4 : bandOpacity(b.band)}
            />
          )}
          {on && <Line x1={b.mid} x2={b.mid} y1={0} y2={bottom} stroke="#E5E5E7" />}
        </React.Fragment>
      );
    })}
  </>
);

/** A legend swatch for a kind of time off */
export const TimeOffSwatch = ({ color, label }: { color: string; label: string }) => (
  <View className="flex-row items-center gap-1.5">
    <View className="w-3 h-2.5 rounded-sm" style={{ backgroundColor: color, opacity: 0.5 }} />
    <P className="text-[12px] text-[#8e8e93]">{label}</P>
  </View>
);

/** Swatches for the kinds of time off on the chart: sick, injured, pain or off */
export const TimeOffKey = ({ bands }: { bands: PlacedBand[] }) => (
  <>
    {bands.some(b => b.band.sick) && <TimeOffSwatch color={SICK} label="Sick" />}
    {bands.some(b => b.band.injured) && <TimeOffSwatch color={INJURED} label="Injured" />}
    {bands.some(b => b.band.pain) && <TimeOffSwatch color={PAIN} label="Pain or off" />}
  </>
);

/**
 * Body log runs (Unwell, pain, feels off), plus every sick and injured workout when `workouts` is
 * set; reloads when a body log changes.
 */
export const useTimeOffRuns = (workouts: boolean): TimeOffRun[] => {
  const [runs, setRuns] = useState<TimeOffRun[]>([]);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const off = onBodyLogChange(() => setVersion(v => v + 1));
    return () => {
      off();
    };
  }, []);
  useEffect(() => {
    let live = true;
    Promise.all([workouts ? loadIllness() : Promise.resolve([]), loadTimeOffLogs()])
      .then(([o, logs]) => live && setRuns([...illnessStarts(o), ...bodyLogRuns(logs, new Date())]))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [version, workouts]);
  return runs;
};
