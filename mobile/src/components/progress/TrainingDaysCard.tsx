import Ionicons from "@expo/vector-icons/Ionicons";
import { Canvas, RoundedRect } from "@shopify/react-native-skia";
import { format, isSameDay } from "date-fns";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import type { Outcome } from "../../workout/progress/chart";
import {
  historyDays,
  yearLayout,
  yearSummaries,
  type HeatDay,
  type YearSummary,
} from "../../workout/progress/overview";
import type { ProgressSet } from "../../workout/progress/types";
import { P } from "../P";
import { Label } from "./parts";

const CELL = 12;
const GAP = 3;
const STEP = CELL + GAP;
const MONTH_GAP = 6;
const LABELS_H = 16;
const BARS_H = 40;
/** Weekday names, every other one, Monday on top like a calendar */
const DAYS = ["Mon", "", "Wed", "", "Fri", "", "Sun"];
const DAY_W = 26;
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

const BLUE = "#0A84FF";
const REST = "#3a3a39";
const SICK = "#FF9F0A";
const INJURED = "#FF453A";
const RECORD = "#FF8A1F";
const LEGEND: [string, string][] = [
  [REST, "Rest"],
  ["rgba(10,132,255,0.3)", "Timer or calendar day"],
  ["rgba(10,132,255,0.55)", "1–9 sets"],
  ["rgba(10,132,255,0.8)", "10–19"],
  [BLUE, "20+"],
  [SICK, "Sick"],
  [INJURED, "Injured"],
];

/** Red for injured, orange for sick, grey for rest, then deeper blue with more sets */
const cellColor = (d: HeatDay) => {
  if (d.ill === 2) return INJURED;
  if (d.ill === 1) return SICK;
  if (!d.workout) return REST;
  if (d.sets === 0) return LEGEND[1][0];
  if (d.sets < 10) return LEGEND[2][0];
  if (d.sets < 20) return LEGEND[3][0];
  return BLUE;
};

const dayText = (d: HeatDay) =>
  d.ill === 2
    ? "Injured"
    : d.ill === 1
      ? "Sick"
      : !d.workout
        ? "Rest day"
        : d.sets
          ? `Workout · ${d.sets} ${d.sets === 1 ? "set" : "sets"}`
          : "Workout (timer or calendar, no sets)";

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);

/** Weeks to scroll to and outline for a moment; `at` changes on every tap so the same run replays */
export type HeatFocus = { from: Date; to: Date; at: number };

/** Training per month as bars, sick or injured time stacked on top in red. */
const MonthBars = ({ months, max }: { months: YearSummary["months"]; max: number }) => (
  <View>
    <View className="flex-row items-end" style={{ height: BARS_H, gap: 3 }}>
      {months.map((m, i) => (
        <View key={i} className="flex-1 justify-end h-full" style={{ opacity: m.has ? 1 : 0.35 }}>
          {m.ill > 0 && (
            <View
              style={{
                height: (m.ill / max) * BARS_H,
                backgroundColor: INJURED,
                borderTopLeftRadius: 3,
                borderTopRightRadius: 3,
              }}
            />
          )}
          <View
            style={{
              height: Math.max((m.train / max) * BARS_H, 3),
              backgroundColor: m.has && m.train ? BLUE : REST,
              borderRadius: 3,
              borderTopLeftRadius: m.ill ? 0 : 3,
              borderTopRightRadius: m.ill ? 0 : 3,
            }}
          />
        </View>
      ))}
    </View>
    <View className="flex-row mt-1" style={{ gap: 3 }}>
      {MONTHS.map((m, i) => (
        <P key={i} className="flex-1 text-center text-[10px] text-[#6b6b6e]">
          {m}
        </P>
      ))}
    </View>
  </View>
);

/**
 * One year's days, months apart: week columns with a gap and a name for each month, weekday names
 * that stay put, today ringed, and the tapped day spelled out underneath.
 */
const YearDays = ({
  days,
  year,
  now,
  focus,
}: {
  days: HeatDay[];
  year: number;
  now: Date;
  focus?: HeatFocus | null;
}) => {
  const scroll = useRef<ScrollViewInstance>(null);
  const [viewWidth, setViewWidth] = useState(0);
  const [picked, setPicked] = useState<HeatDay | null>(null);
  const { columns, labels, width } = useMemo(() => yearLayout(days, year, STEP, MONTH_GAP), [days, year]);
  const glow = useSharedValue(0);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  const gridW = Math.max(width - GAP, 0);

  // The focused weeks inside this year, as an x range
  const inFocus = focus
    ? columns.filter(c => c.monday >= startOfDay(focus.from) && c.monday <= endOfDay(focus.to))
    : [];
  const span = inFocus.length
    ? { x: inFocus[0].x, w: inFocus[inFocus.length - 1].x + CELL - inFocus[0].x }
    : null;

  const scrollTo = (x: number, animated: boolean) => scroll.current?.scrollTo({ x: Math.max(x, 0), animated });
  useEffect(() => {
    // A drawer opened by hand later doesn't replay an old outline
    if (!span || !focus || Date.now() - focus.at > 1500) return;
    // After the drawer has laid out
    requestAnimationFrame(() => scrollTo(span.x - 16, true));
    glow.value = withSequence(
      withTiming(1, { duration: 250, easing: Easing.out(Easing.cubic) }),
      withDelay(1800, withTiming(0, { duration: 500 }))
    );
    // Only a new tap moves it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.at]);

  const onPress = (lx: number, ly: number) => {
    const col = columns.find(c => lx >= c.x - GAP / 2 && lx < c.x + STEP - GAP / 2);
    const row = Math.floor((ly + GAP / 2) / STEP);
    const day = col?.cells[row];
    if (day) setPicked(day);
  };

  return (
    <Animated.View entering={FadeIn.duration(250)} className="mt-2.5">
      <View className="flex-row">
        <View style={{ width: DAY_W }}>
          {DAYS.map((d, i) => (
            <P key={i} className="text-[10px] text-[#6b6b6e]" style={{ height: STEP, lineHeight: CELL }}>
              {d}
            </P>
          ))}
        </View>
        <ScrollView
          ref={scroll}
          horizontal
          style={{ flex: 1 }}
          showsHorizontalScrollIndicator={false}
          onLayout={e => setViewWidth(e.nativeEvent.layout.width)}
          // This year opens on today; past years on January, unless a record outline moves it
          onContentSizeChange={() => {
            if (!span && year === now.getFullYear()) scrollTo(gridW - viewWidth, false);
          }}
        >
          <View style={{ width: gridW }}>
            <Pressable
              onPress={e => onPress(e.nativeEvent.locationX, e.nativeEvent.locationY)}
              accessibilityLabel={`${year}, day by day. Tap a day to see it`}
            >
              <Canvas style={{ width: gridW, height: 7 * STEP - GAP }}>
                {columns.map(c =>
                  c.cells.map((d, row) =>
                    d ? (
                      <RoundedRect
                        key={`${c.x}-${row}`}
                        x={c.x}
                        y={row * STEP}
                        width={CELL}
                        height={CELL}
                        r={3}
                        color={cellColor(d)}
                      />
                    ) : null
                  )
                )}
                {columns.map(c =>
                  c.cells.map((d, row) =>
                    d && (isSameDay(d.date, now) || (picked && isSameDay(d.date, picked.date))) ? (
                      <RoundedRect
                        key={`ring-${c.x}-${row}`}
                        x={c.x - 1.5}
                        y={row * STEP - 1.5}
                        width={CELL + 3}
                        height={CELL + 3}
                        r={4}
                        color="#FFFFFF"
                        style="stroke"
                        strokeWidth={1.5}
                      />
                    ) : null
                  )
                )}
              </Canvas>
            </Pressable>
            <View style={{ height: LABELS_H }}>
              {labels.map(l => (
                <P key={l.x} className="absolute text-[10px] text-[#8e8e93]" style={{ left: l.x, top: 3 }}>
                  {l.text}
                </P>
              ))}
            </View>
            {span && (
              <Animated.View
                pointerEvents="none"
                style={[
                  glowStyle,
                  {
                    position: "absolute",
                    top: -4,
                    left: span.x - 4,
                    width: span.w + 8,
                    height: 7 * STEP - GAP + 8,
                    borderWidth: 2,
                    borderRadius: 6,
                    borderColor: RECORD,
                    shadowColor: RECORD,
                    shadowOpacity: 0.8,
                    shadowRadius: 8,
                  },
                ]}
              />
            )}
          </View>
        </ScrollView>
      </View>
      <View
        className="flex-row items-center gap-2 mt-2 px-2.5 py-2 rounded-[10px] bg-[#232325]"
        style={{ minHeight: 38 }}
      >
        {picked ? (
          <>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: cellColor(picked) }} />
            <P className="text-[13px] text-[#c7c7cc] flex-1">
              <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: "#FFFFFF" }}>
                {format(picked.date, "EEE d MMM yyyy")}
              </P>
              {` · ${dayText(picked)}`}
            </P>
          </>
        ) : (
          <P className="text-[13px] text-[#8e8e93]">Tap a day to see it</P>
        )}
      </View>
    </Animated.View>
  );
};

const YearRow = ({
  summary,
  days,
  max,
  open,
  onToggle,
  now,
  focus,
  first,
  onLayoutY,
}: {
  summary: YearSummary;
  days: HeatDay[];
  max: number;
  open: boolean;
  onToggle: () => void;
  now: Date;
  focus?: HeatFocus | null;
  first: boolean;
  onLayoutY: (y: number) => void;
}) => (
  <View
    className={first ? "pb-3" : "py-3 border-t border-[#3a3a39]"}
    onLayout={e => onLayoutY(e.nativeEvent.layout.y)}
  >
    <View className="flex-row items-baseline justify-between mb-2">
      <P className="text-[17px]" fontFamily="Rubik-SemiBold">
        {summary.year}
      </P>
      <P className="text-[12px] text-[#8e8e93]">
        {summary.days} days · {summary.sets.toLocaleString("en")} sets
        {summary.off > 0 && (
          <P className="text-[12px]" style={{ color: SICK }}>
            {` · ${summary.off} off`}
          </P>
        )}
      </P>
    </View>
    <MonthBars months={summary.months} max={max} />
    {open && <YearDays days={days} year={summary.year} now={now} focus={focus} />}
    <Pressable
      onPress={onToggle}
      className="flex-row items-center justify-center gap-1 mt-2 py-1.5 rounded-lg active:bg-[#3a3a39]"
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${open ? "Hide" : "Show"} ${summary.year} day by day`}
    >
      <P className="text-[13px]" fontFamily="Rubik-Medium" style={{ color: "#8e8e93" }}>
        {open ? "Hide days" : "Show days"}
      </P>
      <Ionicons name={open ? "chevron-up" : "chevron-down"} size={14} color="#8e8e93" />
    </Pressable>
  </View>
);

/**
 * Training year by year, newest first: each year's totals and a bar per month, and a drawer under
 * it that opens the year day by day. This year starts open.
 */
export const TrainingDaysCard = ({
  sets,
  workoutStarts,
  illness,
  now,
  focus,
  onReveal,
}: {
  sets: ProgressSet[];
  workoutStarts: string[];
  illness: Outcome[];
  now: Date;
  focus?: HeatFocus | null;
  /** Asks the screen to scroll to this y inside the card, for the record outline */
  onReveal?: (y: number) => void;
}) => {
  const today = format(now, "yyyy-MM-dd");
  const days = useMemo(
    () => historyDays(sets, workoutStarts, now, illness),
    // `now` is a new Date every render; only the day matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sets, workoutStarts, illness, today]
  );
  const years = useMemo(() => yearSummaries(days), [days]);
  const max = Math.max(1, ...years.flatMap(y => y.months.map(m => m.train + m.ill)));
  const [open, setOpen] = useState(() => new Set([now.getFullYear()]));
  const rowY = useRef(new Map<number, number>());

  useEffect(() => {
    if (!focus) return;
    const from = focus.from.getFullYear();
    const to = focus.to.getFullYear();
    setOpen(o => {
      const next = new Set(o);
      for (let y = from; y <= to; y++) next.add(y);
      return next;
    });
    // The newest focused year is the top one; reveal it once the drawers have opened
    requestAnimationFrame(() => {
      const y = rowY.current.get(to);
      if (y != null) onReveal?.(y);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.at]);

  const toggle = (year: number) =>
    setOpen(o => {
      const next = new Set(o);
      if (next.has(year)) next.delete(year);
      else next.add(year);
      return next;
    });

  return (
    <View className="bg-[#2c2c2b] rounded-2xl p-3.5">
      <Label left="Training by year" right={years.length ? `since ${years[years.length - 1].year}` : undefined} />
      {years.map((y, i) => (
        <YearRow
          key={y.year}
          summary={y}
          days={days}
          max={max}
          open={open.has(y.year)}
          onToggle={() => toggle(y.year)}
          now={now}
          focus={focus && focus.from.getFullYear() <= y.year && focus.to.getFullYear() >= y.year ? focus : null}
          first={i === 0}
          onLayoutY={v => rowY.current.set(y.year, v)}
        />
      ))}
      <View className="flex-row flex-wrap mt-1" style={{ columnGap: 12, rowGap: 6 }}>
        {LEGEND.map(([color, label]) => (
          <View key={label} className="flex-row items-center gap-1">
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color }} />
            <P className="text-[11px] text-[#8e8e93]">{label}</P>
          </View>
        ))}
      </View>
    </View>
  );
};
