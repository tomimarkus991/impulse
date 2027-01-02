import { format as formatDate } from "date-fns";
import * as Haptics from "expo-haptics";
import React, { useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Svg, { Circle, Line, Path, Polyline, Text as SvgText } from "react-native-svg";
import { bandLabel } from "../../measure/chart";
import { getAverageOnly, setAverageOnly } from "../../settings/chartRange";
import { outcomeText } from "../../workout/eventOutcome";
import {
  availableRanges,
  dateTicks,
  gridLines,
  illnessNear,
  inRange,
  movingAverage,
  nearestIndex,
  rangeChange,
  RANGES,
  rangeStart,
  type IllnessRun,
  type Range,
} from "../../workout/progress/chart";
import { P } from "../P";
import {
  bandTextColor,
  placeBands,
  TimeOffKey,
  TimeOffMarks,
  useTimeOffRuns,
} from "./TimeOffMarks";

export type ChartPoint = {
  at: string;
  value: number;
  pr: boolean;
  flag: boolean;
  /** What the hold readout says for this point, e.g. "8 reps · +7 kg"; the formatted value without it */
  detail?: string;
  /** Passed to onPointPress: the workout, or the week for volume */
  id?: string;
  /** What was logged around it, under the readout's date: "Tired · Effort 8/10 · Hard" */
  context?: string | null;
};

/** Room above the plot for flags, and below it for the dates */
const TOP = 16;
const BOTTOM = 20;
/** Keeps the end dots inside the edges */
const SIDE = 6;
const FLAG = 26;
/** A date label this close to an edge is anchored to it, so it isn't cut off */
const EDGE = 24;
/** Width of one character of the 10 px axis numbers, for the gutter they sit in */
const CHAR_W = 5.6;
/** How long a finger rests before the readout starts; a quicker move scrolls the page */
const HOLD_MS = 200;

type Held =
  { kind: "point"; i: number } | { kind: "illness"; i: number } | { kind: "band"; i: number };

/** "Injured next day": a sick or injured run beside the held session */
const nearText = (status: IllnessRun["status"], days: number) => {
  const what = outcomeText(status, null);
  if (days === 0) return `${what} that day`;
  if (days === 1) return `${what} next day`;
  if (days === -1) return `${what} day before`;
  return days > 0 ? `${what} in ${days} days` : `${what} ${-days} days before`;
};

/** 1M · 2M · 6M · 1Y · All; a range with no sessions in it is greyed out. */
const RangeRow = ({
  range,
  ranges,
  onRange,
}: {
  range: Range;
  ranges: Range[];
  onRange: (r: Range) => void;
}) => (
  <View className="flex-row gap-1 h-7">
    {RANGES.map(r => {
      const on = r === range;
      const enabled = ranges.includes(r);
      return (
        <Pressable
          key={r}
          accessibilityRole="button"
          accessibilityState={{ selected: on, disabled: !enabled }}
          disabled={!enabled}
          onPress={() => onRange(r)}
          className="flex-1 items-center justify-center rounded-lg"
          style={{ backgroundColor: on ? "#3a3a39" : undefined, opacity: enabled ? 1 : 0.3 }}
        >
          <P
            className="text-[12px]"
            // Colour in style: a colour class loses to P's own text colour
            style={{ color: on ? "#E5E5E7" : "#8e8e93" }}
            fontFamily="Rubik-SemiBold"
          >
            {r}
          </P>
        </Pressable>
      );
    })}
  </View>
);

/**
 * One exercise's sessions over time: a blue line, yellow PR dots, purple flags, and sick, injured
 * and pain or feels-off marks under it (see TimeOffMarks).
 * Range buttons pick how far back it shows; holding a finger on it reads out the nearest session or
 * sick/injured run in place of the buttons.
 */
export const ProgressChart = ({
  points: allPoints,
  illness: allIllness,
  width,
  height = 160,
  format,
  whole = false,
  weekly = false,
  range: picked,
  onRangeChange,
  formatChange,
  onPointPress,
  estimate,
  now: nowProp,
}: {
  points: ChartPoint[];
  illness: IllnessRun[];
  width: number;
  height?: number;
  format: (value: number) => string;
  /** Counts (reps, sets): grid lines sit on whole numbers */
  whole?: boolean;
  /** Each point is a week (volume), so the readout says "Week of …" */
  weekly?: boolean;
  range: Range;
  onRangeChange: (range: Range) => void;
  /** "+1.5 kg": the change over the shown range, beside the legend */
  formatChange?: (change: number) => string;
  /** A tap on the chart: the nearest point's id */
  onPointPress?: (id: string) => void;
  /** Today's estimate while a workout runs: a dashed line to a hollow point, "today ≈ 41" */
  estimate?: { at: string; value: number; label: string } | null;
  now?: Date;
}) => {
  const [now] = useState(() => nowProp ?? new Date());
  // Unwell, pain and feels-off body logs, drawn as on the weight chart
  const logRuns = useTimeOffRuns(false);
  const [held, setHeld] = useState<Held | null>(null);
  // Only the 4-week average: the session-to-session jumps hidden
  const [averageOnly, setAverageOnlyState] = useState(getAverageOnly);
  const toggleAverage = () => {
    setAverageOnlyState(!averageOnly);
    setAverageOnly(!averageOnly);
  };

  const ranges = useMemo(() => availableRanges(allPoints, now), [allPoints, now]);
  // A remembered range with nothing in it for this exercise shows everything
  const range = ranges.includes(picked) ? picked : "All";
  const points = useMemo(() => inRange(allPoints, range, now), [allPoints, range, now]);

  // Time span: a range runs from its start to today; All runs from the first session to the last
  const start = rangeStart(range, now);
  const estAt = estimate ? Date.parse(estimate.at) : null;
  const t0 = start ? start.getTime() : points.length ? Date.parse(points[0].at) : (estAt ?? 0);
  const t1 = Math.max(
    start ? now.getTime() : points.length ? Date.parse(points.at(-1)!.at) : 0,
    estAt ?? 0
  );
  const values = [...points.map(p => p.value), ...(estimate ? [estimate.value] : [])];
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  // 10 % padding; a flat line gets room around it too
  const pad = (max - min) * 0.1 || Math.max(Math.abs(max) * 0.1, 1);
  const lo = min - pad;
  const grid = gridLines(lo, max + pad, whole, values.length ? max : undefined);
  // The top line can sit above the padding, so the peak's label has a line to read off
  const hi = Math.max(max + pad, grid[0]);
  // The axis numbers get their own strip on the left, so no line is drawn over them
  const gutter = Math.ceil(Math.max(0, ...grid.map(v => format(v).length)) * CHAR_W) + 6;
  const x = (t: number) =>
    t1 === t0
      ? gutter + (width - gutter) / 2
      : gutter + SIDE + ((t - t0) / (t1 - t0)) * (width - gutter - SIDE * 2);

  const xy = points.map((p, i) => ({ ...p, i, cx: x(Date.parse(p.at)) }));
  // A long injury (until set) is a band over its time off, clipped to the span; others are lines
  const lines = allIllness
    .filter(r => {
      const t = Date.parse(r.at);
      return t <= t1 && Date.parse(r.until ?? r.at) >= t0 && t1 > t0;
    })
    .map(r => {
      const from = Date.parse(r.at);
      const lx = x(Math.max(from, t0));
      const rx = r.until ? x(Math.min(Date.parse(r.until), t1)) : null;
      // The hold snaps to a band's middle, so anywhere across it finds it
      return { ...r, lx, rx, startShown: from >= t0, hx: rx == null ? lx : (lx + rx) / 2 };
    });
  // What's drawn: soft bands over the time off (ticks for a day or two), sick and injured runs less
  // than a week apart joined, so many short runs don't stack into a wall of lines. The hold still
  // reads each sick or injured run (lines above); a body log's band is held as a whole
  const bands = placeBands([...allIllness, ...logRuns], t0, t1, x);
  // Body logs held on their own, as their bands may join a workout's
  const logBands = placeBands(logRuns, t0, t1, x);

  // Hold: snap to the nearest session or illness line, with a tick on each new one. The gesture is
  // made once, so it reads the current targets through a ref
  const targetsRef = useRef<{ kind: Held["kind"]; i: number; x: number }[]>([]);
  const pointIdsRef = useRef<(string | undefined)[]>([]);
  pointIdsRef.current = xy.map(p => p.id);
  targetsRef.current = [
    ...xy.map(p => ({ kind: "point" as const, i: p.i, x: p.cx })),
    ...lines.map((l, i) => ({ kind: "illness" as const, i, x: l.hx })),
    ...logBands.map((b, i) => ({ kind: "band" as const, i, x: b.mid })),
  ];
  const heldRef = useRef<Held | null>(null);
  const pressRef = useRef(onPointPress);
  pressRef.current = onPointPress;
  const gesture = useMemo(() => {
    const snap = (fingerX: number) => {
      const ts = targetsRef.current;
      const k = nearestIndex(
        ts.map(t => t.x),
        fingerX
      );
      if (k < 0) return;
      const prev = heldRef.current;
      if (prev?.kind === ts[k].kind && prev.i === ts[k].i) return;
      const next = { kind: ts[k].kind, i: ts[k].i } as Held;
      heldRef.current = next;
      setHeld(next);
      Haptics.selectionAsync().catch(() => {});
    };
    const hold = Gesture.Pan()
      .activateAfterLongPress(HOLD_MS)
      .runOnJS(true)
      .onStart(e => snap(e.x))
      .onUpdate(e => snap(e.x))
      .onFinalize(() => {
        heldRef.current = null;
        setHeld(null);
      });
    // A quick tap jumps to the nearest session; holding past HOLD_MS starts the readout instead
    const tap = Gesture.Tap()
      .maxDuration(HOLD_MS)
      .runOnJS(true)
      .onEnd((e, ok) => {
        const pts = targetsRef.current.filter(t => t.kind === "point");
        const k = nearestIndex(
          pts.map(t => t.x),
          e.x
        );
        const id = k < 0 ? undefined : pointIdsRef.current[pts[k].i];
        if (ok && id) pressRef.current?.(id);
      });
    return Gesture.Race(hold, tap);
  }, []);

  if (!allPoints.length && !estimate) {
    return (
      <View style={{ height }} className="items-center justify-center">
        <P className="text-[14px] text-[#8e8e93]">No sets for this yet</P>
      </View>
    );
  }
  if (width <= 0) return <View style={{ height: height + 36 }} />;

  const plotBottom = height - BOTTOM;
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (plotBottom - TOP);

  // The faint 4-week average, once there's enough to average
  const trend = xy.length >= 3 ? movingAverage(points) : null;
  const change = formatChange ? rangeChange(points) : null;
  const changeText =
    change == null || !formatChange
      ? null
      : `${formatChange(change)} ${
          range === "All"
            ? `since ${formatDate(new Date(points[0].at), "MMM yyyy")}`
            : `in ${range}`
        }`;
  const ticks =
    t1 === t0 ? [{ t: t0, label: formatDate(new Date(t0), "d MMM yyyy") }] : dateTicks(t0, t1);

  const key = [
    xy.some(p => p.pr) && {
      label: "PR",
      mark: <View className="size-2.5 rounded-full" style={{ backgroundColor: "#FFD60A" }} />,
    },
    xy.some(p => p.flag) && {
      label: "First or Log result",
      mark: <View className="size-2.5 rounded-sm" style={{ backgroundColor: "#BF5AF2" }} />,
    },
    trend && {
      label: averageOnly ? "4-week average only" : "4-week average",
      mark: (
        <View
          className="w-3 h-1 rounded-full"
          style={{ backgroundColor: "#0A84FF", opacity: averageOnly ? 1 : 0.35 }}
        />
      ),
      // Tapped, it hides the session line; tapped again, it brings it back
      onPress: toggleAverage,
      on: averageOnly,
    },
  ].filter(Boolean) as {
    label: string;
    mark: React.ReactNode;
    onPress?: () => void;
    on?: boolean;
  }[];

  // The held target, if it's still on the chart
  const heldPoint = held?.kind === "point" ? xy[held.i] : undefined;
  const heldLine = held?.kind === "illness" ? lines[held.i] : undefined;
  const heldBand = held?.kind === "band" ? logBands[held.i] : undefined;
  const heldX = heldPoint?.cx ?? heldLine?.hx ?? heldBand?.mid;

  const readout = () => {
    if (heldPoint) {
      const d = new Date(heldPoint.at);
      // Sick or injured beside it: said in the readout, as its line can sit right on the session
      const near = weekly ? null : illnessNear(heldPoint.at, allIllness);
      return (
        <>
          <View className="shrink">
            <P className="text-[12px] text-[#8e8e93]">
              {weekly
                ? `Week of ${formatDate(d, "d MMM yyyy")}`
                : formatDate(d, near ? "d MMM yyyy" : "EEE d MMM yyyy")}
            </P>
            {!!heldPoint.context && (
              <P className="text-[11px] text-[#a1a1a6]" numberOfLines={1}>
                {heldPoint.context}
              </P>
            )}
          </View>
          <P className="text-[14px] shrink" fontFamily="Rubik-SemiBold" numberOfLines={1}>
            {heldPoint.detail ?? format(heldPoint.value)}
            {near && (
              <P className="text-[14px]" style={{ color: "#FF453A" }} fontFamily="Rubik-SemiBold">
                {` · ${nearText(near.run.status, near.days)}`}
              </P>
            )}
          </P>
        </>
      );
    }
    if (heldLine) {
      return (
        <>
          <P className="text-[12px] text-[#8e8e93]">
            {heldLine.until
              ? `${formatDate(new Date(heldLine.at), "d MMM")} – ${formatDate(new Date(heldLine.until), "d MMM yyyy")}`
              : formatDate(new Date(heldLine.at), "EEE d MMM yyyy")}
          </P>
          <P
            className="text-[14px] shrink"
            // Colour in style: a colour class loses to P's own text colour
            style={{ color: "#FF453A" }}
            fontFamily="Rubik-SemiBold"
            numberOfLines={1}
          >
            {outcomeText(heldLine.status, heldLine.note)}
            {heldLine.days > 1 ? ` · ${heldLine.days} days` : ""}
          </P>
        </>
      );
    }
    if (heldBand) {
      return (
        <P
          className="text-[13px] shrink"
          style={{ color: bandTextColor(heldBand.band) }}
          fontFamily="Rubik-SemiBold"
          numberOfLines={2}
        >
          {bandLabel(heldBand.band)}
        </P>
      );
    }
    return null;
  };

  return (
    <View>
      {/* One height for both, so the chart doesn't jump when a readout with a context line shows */}
      <View className="h-9 justify-center">
        {heldX != null ? (
          <View className="flex-row items-center justify-between gap-3 px-0.5">{readout()}</View>
        ) : (
          <RangeRow range={range} ranges={ranges} onRange={onRangeChange} />
        )}
      </View>
      <GestureDetector gesture={gesture}>
        <View className="mt-2" collapsable={false}>
          <Svg width={width} height={height}>
            {grid.map(v => (
              <React.Fragment key={v}>
                <Line x1={gutter} y1={y(v)} x2={width} y2={y(v)} stroke="#3a3a39" strokeWidth={1} />
                <SvgText
                  x={0}
                  y={y(v) + 3.5}
                  fill="#6b6b6e"
                  fontSize={10}
                  fontFamily="Rubik-Regular"
                >
                  {format(v)}
                </SvgText>
              </React.Fragment>
            ))}
            {ticks.map(k => {
              const px = x(k.t);
              const anchor = px < gutter + EDGE ? "start" : px > width - EDGE ? "end" : "middle";
              return (
                <SvgText
                  key={k.t}
                  x={anchor === "start" ? gutter : anchor === "end" ? width : px}
                  y={height - 4}
                  textAnchor={anchor}
                  fill="#6b6b6e"
                  fontSize={10}
                  fontFamily="Rubik-Regular"
                >
                  {k.label}
                </SvgText>
              );
            })}
            {/* Orange for sick, red for injured, pink for pain or feeling off; under the line */}
            <TimeOffMarks bands={bands} top={TOP} bottom={plotBottom} />
            {trend && (
              <Polyline
                points={xy.map((p, i) => `${p.cx},${y(trend[i])}`).join(" ")}
                fill="none"
                stroke="#0A84FF"
                strokeOpacity={averageOnly ? 1 : 0.35}
                strokeWidth={averageOnly ? 2.5 : 4}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {xy.length > 1 && !(trend && averageOnly) && (
              <Polyline
                points={xy.map(p => `${p.cx},${y(p.value)}`).join(" ")}
                fill="none"
                stroke="#0A84FF"
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
            )}
            {xy
              .filter(p => p.flag)
              .map(p => {
                const cy = y(p.value);
                const top = Math.max(cy - FLAG, 2);
                // Near the right edge the flag waves left, so it isn't cut off
                const wave = p.cx + 11 > width ? -10 : 10;
                return (
                  <React.Fragment key={`f${p.i}`}>
                    <Line x1={p.cx} y1={top} x2={p.cx} y2={cy} stroke="#BF5AF2" strokeWidth={2} />
                    <Path d={`M${p.cx} ${top} l${wave} 4 l${-wave} 4z`} fill="#BF5AF2" />
                  </React.Fragment>
                );
              })}
            {xy.map(p =>
              p.pr ? (
                <Circle key={`p${p.i}`} cx={p.cx} cy={y(p.value)} r={4} fill="#FFD60A" />
              ) : xy.length === 1 ? (
                <Circle key={`p${p.i}`} cx={p.cx} cy={y(p.value)} r={4} fill="#0A84FF" />
              ) : null
            )}
            {estimate && estAt != null && (
              <>
                {xy.length > 0 && (
                  <Line
                    x1={xy.at(-1)!.cx}
                    y1={y(xy.at(-1)!.value)}
                    x2={x(estAt)}
                    y2={y(estimate.value)}
                    stroke="#0A84FF"
                    strokeWidth={2.5}
                    strokeDasharray="5 5"
                  />
                )}
                <Circle
                  cx={x(estAt)}
                  cy={y(estimate.value)}
                  r={5}
                  fill="#2c2c2b"
                  stroke="#0A84FF"
                  strokeWidth={2.5}
                />
                <SvgText
                  x={Math.min(width, Math.max(gutter, x(estAt) + 6))}
                  y={Math.max(11, y(estimate.value) - 10)}
                  textAnchor="end"
                  fill="#8ab8ff"
                  fontSize={12}
                  fontFamily="Rubik-Medium"
                >
                  {estimate.label}
                </SvgText>
              </>
            )}
            {heldX != null && (
              <>
                <Line
                  x1={heldX}
                  y1={0}
                  x2={heldX}
                  y2={plotBottom}
                  stroke="#E5E5E7"
                  strokeWidth={1}
                />
                {heldPoint && (
                  <Circle
                    cx={heldPoint.cx}
                    cy={y(heldPoint.value)}
                    r={5}
                    fill="#0A84FF"
                    stroke="#E5E5E7"
                    strokeWidth={2}
                  />
                )}
              </>
            )}
          </Svg>
        </View>
      </GestureDetector>
      {(key.length > 0 || bands.length > 0 || changeText) && (
        <View className="flex-row items-start gap-3 mt-2">
          <View className="flex-1 flex-row flex-wrap gap-x-3.5 gap-y-1">
            {key.map(k =>
              k.onPress ? (
                <Pressable
                  key="average"
                  accessibilityRole="switch"
                  accessibilityState={{ checked: k.on }}
                  accessibilityLabel="Show only the 4-week average"
                  onPress={k.onPress}
                  hitSlop={8}
                  className="flex-row items-center gap-1.5"
                >
                  {k.mark}
                  <P
                    className="text-[12px]"
                    // Colour in style: a colour class loses to P's own text colour
                    style={{ color: k.on ? "#E5E5E7" : "#8e8e93", textDecorationLine: "underline" }}
                  >
                    {k.label}
                  </P>
                </Pressable>
              ) : (
                <View key={k.label} className="flex-row items-center gap-1.5">
                  {k.mark}
                  <P className="text-[12px] text-[#8e8e93]">{k.label}</P>
                </View>
              )
            )}
            <TimeOffKey bands={bands} />
          </View>
          {changeText && (
            <P className="text-[12px]" fontFamily="Rubik-Medium">
              {changeText}
            </P>
          )}
        </View>
      )}
    </View>
  );
};
