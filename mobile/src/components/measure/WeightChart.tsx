import { addYears, format, startOfDay } from "date-fns";
import * as Haptics from "expo-haptics";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Directions, Gesture, GestureDetector } from "react-native-gesture-handler";
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { loadTimeOffLogs, onBodyLogChange } from "../../db/bodyLog";
import { loadIllness } from "../../db/progressHistory";
import type { SelectWeighIn } from "../../db/types";
import {
  availableWeightRanges,
  bandLabel,
  isWeeklyRange,
  weighInStats,
  lineEdge,
  lineExit,
  weighInYears,
  yearSpan,
  timeOffBands,
  bodyLogRuns,
  type TimeOffRun,
  WEIGHT_RANGES,
  weightAverageLine,
  weightRangeChange,
  weightRangeStart,
  weighInsInRange,
  spacedDots,
  type WeightRange,
} from "../../measure/chart";
import { changeColor, signed } from "../../measure/display";
import { isAfternoon } from "../../measure/rules";
import {
  getWeightRange,
  getWeightYear,
  setWeightRange,
  setWeightYear,
} from "../../settings/chartRange";
import { Icon } from "../ui/Icon";
import { dateTicks, gridLines, illnessStarts, nearestIndex } from "../../workout/progress/chart";
import { P } from "../P";

const BLUE = "#0A84FF";
const GREY = "#8e8e93";
/** The least room between two drawn weigh-in dots, in px */
const DOT_GAP = 10;
/** Readout text for a held band: lighter than the band colours so it reads on black */
const SICK_TEXT = "#FFB340";
const INJURED_TEXT = "#FF6961";
const RED = "#FF453A";
/** Short pain or feels off from the body log */
const PINK = "#FF6FB5";
const ORANGE = "#FF9F0A";
const H = 170;
const TOP = 10;
const BOTTOM = 20;
const GUTTER = 30;
const SIDE = 6;
/** How near a weigh-in dot or band has to be for a hold to pick it over the line, in px */
const SNAP = 14;
/** About the widest x-axis label, "Dec 2026" at 10 px */
const LABEL_W = 48;

/** A legend key for the time-off bands */
const Swatch = ({ color, label }: { color: string; label: string }) => (
  <View className="flex-row items-center gap-1.5">
    <View className="w-3 h-2.5 rounded-sm" style={{ backgroundColor: color, opacity: 0.5 }} />
    <P className="text-[12px] text-[#8e8e93]">{label}</P>
  </View>
);

/** A legend key for a line */
const Key = ({ color, label, faint }: { color: string; label: string; faint?: boolean }) => (
  <View className="flex-row items-center gap-1.5">
    <View
      className="w-3.5 h-[3px] rounded-full"
      style={{ backgroundColor: color, opacity: faint ? 0.6 : 1 }}
    />
    <P className="text-[12px] text-[#8e8e93]">{label}</P>
  </View>
);

/** One of the year summary tiles under the stepper */
const Tile = ({ label, value }: { label: string; value: string }) => (
  <View className="flex-1 items-center rounded-[10px] bg-[#222221] py-1.5">
    <P className="text-[10px] uppercase tracking-wider text-[#8e8e93]">{label}</P>
    <P
      className="text-[14px]"
      fontFamily="Rubik-SemiBold"
      style={{ fontVariant: ["tabular-nums"] }}
    >
      {value}
    </P>
  </View>
);

type Pt = { day: Date; average: number };

/** The average line over a span, carried in from the left edge and, for a past span, out to the right */
const spanLine = (
  oldestFirst: SelectWeighIn[],
  start: Date,
  end: Date,
  weekly: boolean,
  exitRight: boolean
): Pt[] => {
  const own = weightAverageLine(oldestFirst, start, end, weekly);
  const edge = lineEdge(oldestFirst, own, start);
  const exit = exitRight ? lineExit(oldestFirst, own, end) : null;
  const withEdge = edge && (!own[0] || edge.day < own[0].day) ? [edge, ...own] : own;
  return exit && (!withEdge.at(-1) || exit.day > withEdge.at(-1)!.day)
    ? [...withEdge, exit]
    : withEdge;
};

/** The line's value at time `t`, between its points; null outside it */
const lineAt = (line: Pt[], t: number): number | null => {
  if (!line.length || t < line[0].day.getTime() || t > line.at(-1)!.day.getTime()) return null;
  const i = line.findIndex(p => p.day.getTime() >= t);
  const b = line[i];
  if (i === 0 || b.day.getTime() === t) return b.average;
  const a = line[i - 1];
  const share = (t - a.day.getTime()) / (b.day.getTime() - a.day.getTime());
  return a.average + (b.average - a.average) * share;
};

/** The line up to `end`, with a point on `end` where it runs past it */
const clipLine = (line: Pt[], end: Date): Pt[] => {
  const t = end.getTime();
  const i = line.findIndex(p => p.day.getTime() > t);
  if (i === -1) return line;
  if (i === 0) return [];
  const a = line[i - 1];
  const b = line[i];
  const share = (t - a.day.getTime()) / (b.day.getTime() - a.day.getTime());
  return [
    ...line.slice(0, i),
    {
      day: new Date(t),
      average: Math.round((a.average + (b.average - a.average) * share) * 10) / 10,
    },
  ];
};

/** One button in the range row */
const RangeButton = ({
  label,
  on,
  enabled,
  onPress,
}: {
  label: string;
  on: boolean;
  enabled: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ selected: on, disabled: !enabled }}
    disabled={!enabled}
    onPress={onPress}
    className="flex-1 items-center justify-center rounded-lg"
    style={{ backgroundColor: on ? "#3a3a39" : "#222221", opacity: enabled ? 1 : 0.35 }}
  >
    <P
      className="text-[13px]"
      fontFamily="Rubik-Medium"
      style={{ color: on ? "#FFFFFF" : "#a1a1a6" }}
    >
      {label}
    </P>
  </Pressable>
);

/** In place of the range row while a year shows: ‹ 2024 › steps through years with weigh-ins */
const YearStepper = ({
  year,
  years,
  onYear,
  onRanges,
}: {
  year: number;
  years: number[];
  onYear: (y: number) => void;
  onRanges: () => void;
}) => {
  const i = years.indexOf(year);
  const step = (dir: -1 | 1) => {
    const to = years[i + dir];
    if (to != null) onYear(to);
  };
  const arrow = (dir: -1 | 1) => {
    const disabled = years[i + dir] == null;
    return (
      <Pressable
        onPress={() => step(dir)}
        disabled={disabled}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? "Earlier year" : "Later year"}
        style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.8 : 1 }] })}
      >
        <Icon
          name={dir < 0 ? "chevron-left" : "chevron-right"}
          size={22}
          color={disabled ? "#48484a" : "#E5E5E7"}
        />
      </Pressable>
    );
  };
  return (
    <View className="flex-row items-center h-7 my-2 px-1">
      <View className="flex-1 flex-row items-center justify-center gap-6">
        {arrow(-1)}
        <P
          className="text-[16px] w-14 text-center"
          fontFamily="Rubik-SemiBold"
          accessibilityRole="header"
        >
          {year}
        </P>
        {arrow(1)}
      </View>
      <Pressable
        onPress={onRanges}
        hitSlop={10}
        accessibilityRole="button"
        className="active:opacity-60"
      >
        <P className="text-[13px]" style={{ color: BLUE }} fontFamily="Rubik-Medium">
          Ranges
        </P>
      </Pressable>
    </View>
  );
};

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
  // A calendar year shown instead of the range; only a year with weigh-ins
  const years = useMemo(() => weighInYears(oldestFirst), [oldestFirst]);
  const [pickedYear, setPickedYear] = useState<number | null>(getWeightYear);
  const year = pickedYear != null && years.includes(pickedYear) ? pickedYear : null;
  const pickYear = (y: number | null) => {
    setPickedYear(y);
    setWeightYear(y);
  };
  const span = year != null ? yearSpan(year, now) : null;
  const points = useMemo(
    () =>
      span
        ? oldestFirst.filter(p => {
            const t = Date.parse(p.at);
            return t >= span.from.getTime() && t <= span.to.getTime();
          })
        : weighInsInRange(oldestFirst, range, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [oldestFirst, range, now, year]
  );
  const start =
    span?.from ?? weightRangeStart(range, now) ?? (points[0] ? new Date(points[0].at) : now);
  const end = span?.to ?? now;
  // Weigh-ins before the span carry the line in from the left edge, and after a past year out
  // to its right edge
  const line = useMemo(
    () => spanLine(oldestFirst, start, end, !span && isWeeklyRange(range), !!span),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [oldestFirst, start.getTime(), end.getTime(), range, year]
  );
  // In a year, the year before it moved forward a year, faint behind this one, and its weigh-ins
  const prevYear = year != null && years.includes(year - 1) ? year - 1 : null;
  const prev = useMemo(() => {
    if (prevYear == null) return null;
    const ps = yearSpan(prevYear, now);
    const pts = oldestFirst.filter(p => {
      const t = Date.parse(p.at);
      return t >= ps.from.getTime() && t <= ps.to.getTime();
    });
    // The whole year, carried in and out from the weigh-ins either side like this year's line
    const shifted = spanLine(oldestFirst, ps.from, ps.to, false, true).map(p => ({
      day: addYears(p.day, 1),
      average: p.average,
    }));
    // This year runs only to today: cut the line there rather than drop its last stretch
    return { line: clipLine(shifted, end), stats: weighInStats(pts) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oldestFirst, prevYear, end.getTime()]);
  const stats = span ? weighInStats(points) : null;
  const vsPrev =
    stats && prev?.stats ? Math.round((stats.average - prev.stats.average) * 10) / 10 : null;
  // A held weigh-in (index into points), time-off band (index into bands), or a day on the line
  // (its start, in ms) where no weigh-in is near the finger
  const [held, setHeld] = useState<{ kind: "point" | "band" | "day"; i: number } | null>(null);
  // Sick and injured workouts, drawn as on the exercise charts, plus Unwell, pain and feels-off
  // body logs; reloads when a log changes
  const [illness, setIllness] = useState<TimeOffRun[]>([]);
  const [logVersion, setLogVersion] = useState(0);
  useEffect(() => {
    const off = onBodyLogChange(() => setLogVersion(v => v + 1));
    return () => {
      off();
    };
  }, []);
  useEffect(() => {
    let live = true;
    Promise.all([loadIllness(), loadTimeOffLogs()])
      .then(
        ([o, logs]) => live && setIllness([...illnessStarts(o), ...bodyLogRuns(logs, new Date())])
      )
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [logVersion]);

  const latest = weighIns[0];
  const change = weightRangeChange(points);
  const t0 = start.getTime();
  const t1 = end.getTime();
  const values = [
    ...points.map(p => p.kg),
    ...line.map(p => p.average),
    ...(prev?.line.map(p => p.average) ?? []),
  ];
  const lo = Math.min(...values) - 0.5;
  const hi = Math.max(...values) + 0.5;
  const x = (t: number) =>
    t1 === t0 ? width / 2 : GUTTER + SIDE + ((t - t0) / (t1 - t0)) * (width - GUTTER - SIDE * 2);
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (H - BOTTOM - TOP);
  const xs = points.map(p => x(Date.parse(p.at)));
  // Only some weigh-ins get a dot (and a hold target) when they crowd: indices into points
  const dots = spacedDots(xs, DOT_GAP);
  const plotBottom = H - BOTTOM;
  // Sick and injured time off as soft bands, nearby runs joined so many short ones stay calm
  const bands =
    t1 > t0
      ? timeOffBands(illness)
          .filter(b => b.from.getTime() <= t1 && b.to.getTime() >= t0)
          .map(b => {
            const lx = x(Math.max(b.from.getTime(), t0));
            const w = Math.max(x(Math.min(b.to.getTime(), t1)) - lx, 2);
            return { lx, w, mid: lx + w / 2, band: b };
          })
      : [];
  const anySick = bands.some(b => b.band.sick);
  const anyInjured = bands.some(b => b.band.injured);
  const anyPain = bands.some(b => b.band.pain);

  // Hold targets: the drawn weigh-ins, then the middle of each band
  const targets = [...dots.map(i => xs[i]), ...bands.map(b => b.mid)];
  const targetsRef = useRef(targets);
  targetsRef.current = targets;
  const dotsRef = useRef(dots);
  dotsRef.current = dots;
  // The day under the finger, kept on the line
  const dayAtRef = useRef((_fx: number): number | null => null);
  dayAtRef.current = fx => {
    if (line.length < 2 || t1 <= t0) return null;
    const t = t0 + ((fx - GUTTER - SIDE) / (width - GUTTER - SIDE * 2)) * (t1 - t0);
    const lo = line[0].day.getTime();
    const hi = line.at(-1)!.day.getTime();
    return startOfDay(new Date(Math.min(Math.max(t, lo), hi))).getTime();
  };
  const heldRef = useRef<string | null>(null);
  const swipeRef = useRef((_dir: -1 | 1) => {});
  swipeRef.current = dir => {
    if (year == null) return;
    const to = years[years.indexOf(year) + dir];
    if (to == null) return;
    pickYear(to);
    Haptics.selectionAsync().catch(() => {});
  };
  const gesture = useMemo(() => {
    const snap = (fx: number) => {
      const k = nearestIndex(targetsRef.current, fx);
      const near = k >= 0 && Math.abs(targetsRef.current[k] - fx) <= SNAP;
      // Away from every dot and band, follow the line so the number moves with the finger
      const day = near ? null : dayAtRef.current(fx);
      if (day == null && k < 0) return;
      const n = dotsRef.current.length;
      const next =
        day != null
          ? { kind: "day" as const, i: day }
          : k < n
            ? { kind: "point" as const, i: dotsRef.current[k] }
            : { kind: "band" as const, i: k - n };
      const key = `${next.kind}:${next.i}`;
      if (key === heldRef.current) return;
      // A tick when landing on a weigh-in or band, not on every day slid past
      if (next.kind !== "day") Haptics.selectionAsync().catch(() => {});
      heldRef.current = key;
      setHeld(next);
    };
    const hold = Gesture.Pan()
      .activateAfterLongPress(200)
      .runOnJS(true)
      .onStart(e => snap(e.x))
      .onUpdate(e => snap(e.x))
      .onFinalize(() => {
        heldRef.current = null;
        setHeld(null);
      });
    // In a year, a quick swipe steps to the next year with weigh-ins: left for later, right for earlier
    const swipe = (direction: number, dir: -1 | 1) =>
      Gesture.Fling()
        .direction(direction)
        .runOnJS(true)
        .onEnd(() => swipeRef.current(dir));
    return Gesture.Race(hold, swipe(Directions.LEFT, 1), swipe(Directions.RIGHT, -1));
  }, []);

  if (!latest) return <P className="px-1 text-[15px] text-[#a1a1a6]">No weigh-ins yet</P>;
  const h = held?.kind === "point" ? points[held.i] : null;
  const hb = held?.kind === "band" ? bands[held.i]?.band : null;
  const hd = held?.kind === "day" ? held.i : null;
  const hdKg = hd != null ? lineAt(line, hd) : null;

  return (
    <View>
      <View className="flex-row items-baseline gap-1.5 px-1">
        <P className="text-[34px]" fontFamily="Rubik-SemiBold">
          {(hdKg ?? (h ?? (span ? points.at(-1) : undefined) ?? latest).kg).toFixed(1)}
        </P>
        <P className="text-[15px] text-[#a1a1a6]">kg</P>
        {hd != null && hdKg != null ? (
          <P className="text-[14px] ml-1.5 text-[#a1a1a6]">
            {`${format(new Date(hd), "EEE d MMM yyyy")} · average`}
          </P>
        ) : h ? (
          <P className="text-[14px] ml-1.5 text-[#a1a1a6]">
            {`${format(new Date(h.at), "EEE d MMM yyyy · HH:mm")}${isAfternoon(h.at) ? " · afternoon" : ""}`}
          </P>
        ) : hb ? (
          <P
            className="text-[13px] ml-1.5 flex-1"
            fontFamily="Rubik-Medium"
            style={{ color: hb.pain ? PINK : hb.injured ? INJURED_TEXT : SICK_TEXT }}
            numberOfLines={2}
          >
            {bandLabel(hb)}
          </P>
        ) : (
          change != null && (
            <P
              className="text-[14px] ml-1.5"
              fontFamily="Rubik-Medium"
              style={{ color: changeColor(change) }}
            >
              {year != null
                ? `${signed(change)} kg in ${year}`
                : `${signed(change)} kg since ${format(new Date(points[0].at), isWeeklyRange(range) ? "MMM yyyy" : "d MMM")}`}
            </P>
          )
        )}
      </View>
      {year != null ? (
        <>
          <YearStepper
            year={year}
            years={years}
            onYear={pickYear}
            onRanges={() => pickYear(null)}
          />
          {stats && (
            <View className="flex-row gap-1.5 mb-2">
              <Tile label="Low" value={stats.low.toFixed(1)} />
              <Tile label="High" value={stats.high.toFixed(1)} />
              <Tile label="Average" value={stats.average.toFixed(1)} />
              <Tile label="Weigh-ins" value={String(stats.count)} />
            </View>
          )}
        </>
      ) : (
        <View className="flex-row gap-1 h-7 my-2">
          {WEIGHT_RANGES.map(r => (
            <RangeButton
              key={r}
              label={r}
              on={r === range}
              enabled={ranges.includes(r)}
              onPress={() => {
                setPicked(r);
                setWeightRange(r);
              }}
            />
          ))}
          <RangeButton
            label="Year"
            on={false}
            enabled={years.length > 0}
            onPress={() => pickYear(years.at(-1) ?? null)}
          />
        </View>
      )}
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
              {/* Under the line: orange for sick, red when an injury is part of it, pink for pain */}
              {bands.map((b, n) => {
                const on = held?.kind === "band" && held.i === n;
                return (
                  <React.Fragment key={n}>
                    <Rect
                      x={b.lx}
                      y={TOP}
                      width={b.w}
                      height={plotBottom - TOP}
                      fill={b.band.pain ? PINK : b.band.injured ? RED : ORANGE}
                      fillOpacity={on ? 0.35 : 0.13}
                    />
                    {on && <Line x1={b.mid} x2={b.mid} y1={0} y2={plotBottom} stroke="#E5E5E7" />}
                  </React.Fragment>
                );
              })}
              {/* Last year, a year on, faint behind this one */}
              {prev && prev.line.length > 1 && (
                <Polyline
                  points={prev.line.map(p => `${x(p.day.getTime())},${y(p.average)}`).join(" ")}
                  fill="none"
                  stroke={GREY}
                  strokeOpacity={0.45}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              )}
              {/* Its year in the middle of it, so the line says what it is without the legend */}
              {prevYear != null &&
                prev &&
                prev.line.length > 1 &&
                (() => {
                  const from = prev.line[0].day.getTime();
                  const mid = from + (prev.line.at(-1)!.day.getTime() - from) / 2;
                  const v = lineAt(prev.line, mid);
                  if (v == null) return null;
                  // Above the grey line, or under it when this year's line runs just above
                  const own = lineAt(line, mid);
                  const under = own != null && own > v && y(v) - y(own) < 16;
                  return (
                    <SvgText
                      x={x(mid)}
                      y={under ? y(v) + 14 : y(v) - 6}
                      fill={GREY}
                      fontSize={11}
                      fontWeight="600"
                      textAnchor="middle"
                    >
                      {prevYear}
                    </SvgText>
                  );
                })()}
              {hd != null && hdKg != null && (
                <>
                  <Line
                    x1={x(hd)}
                    x2={x(hd)}
                    y1={0}
                    y2={plotBottom}
                    stroke="#E5E5E7"
                    strokeOpacity={0.5}
                  />
                  <Circle cx={x(hd)} cy={y(hdKg)} r={4} fill={BLUE} />
                </>
              )}
              {dots.map(i => {
                const p = points[i];
                return (
                  <Circle
                    key={p.id}
                    cx={xs[i]}
                    cy={y(p.kg)}
                    r={h === p ? 4 : 1.8}
                    fill={BLUE}
                    opacity={h === p ? 1 : 0.7}
                  />
                );
              })}
              {line.length > 1 && (
                <Polyline
                  points={line.map(p => `${x(p.day.getTime())},${y(p.average)}`).join(" ")}
                  fill="none"
                  stroke={BLUE}
                  strokeWidth={2.2}
                  strokeLinejoin="round"
                />
              )}
              {/* The latest weight: not on a past year, whose line ends at 31 Dec, not a weigh-in */}
              {line.length > 0 && end === now && (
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
      <View className="px-1 mt-1.5 gap-1.5">
        <View className="flex-row flex-wrap items-center gap-x-3.5 gap-y-1">
          <Key color={BLUE} label={year != null ? String(year) : "Average"} />
          {prevYear != null && prev && prev.line.length > 1 && (
            <Key color={GREY} faint label={String(prevYear)} />
          )}
          {anySick && <Swatch color={ORANGE} label="Sick" />}
          {anyInjured && <Swatch color={RED} label="Injured" />}
          {anyPain && <Swatch color={PINK} label="Pain or off" />}
          <P className="ml-auto text-[12px] text-[#6b6b6e]">Hold to read</P>
        </View>
        {year != null && prevYear != null && vsPrev != null && (
          <P className="text-[12px] text-[#8e8e93]">
            {`${year} averages `}
            <P
              className="text-[12px]"
              fontFamily="Rubik-SemiBold"
              style={{ color: changeColor(vsPrev) }}
            >
              {`${signed(vsPrev)} kg`}
            </P>
            {` vs ${prevYear}`}
          </P>
        )}
      </View>
    </View>
  );
};
