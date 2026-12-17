import {
  BlurMask,
  Canvas,
  Group,
  LinearGradient,
  RoundedRect,
  Text as SkiaText,
  useFont,
  vec,
} from "@shopify/react-native-skia";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import {
  Easing,
  type SharedValue,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { addDays, format as fmt, startOfWeek, subWeeks } from "date-fns";
import type { Outcome } from "../../workout/progress/chart";
import { awayWeeks, illWeeks, weekCounts, weekStreaks } from "../../workout/progress/overview";
import { P } from "../P";
import { Chevron } from "./parts";

/** Workouts a week that keep a streak going */
export const STREAK_MIN = 2;
const WEEKS = 26;
const ORANGE = "#FF8A1F";
const PINK = "#FF2E7E";
/** A sick or injured week: the streak pauses there */
const PAUSED = "rgba(255,69,58,0.55)";

const BAR_H = 70;
/** Room around the bars for the glow, which the canvas would clip */
const GLOW = 8;
const BAR_GAP = 4;
const STAGGER = 35;
const RISE = 600;
const COUNT = 1200;

const NUMBER_SIZE = 64;
const NUMBER_H = 70;

const easeOut = (k: number) => {
  "worklet";
  return 1 - (1 - k) ** 3;
};

/** One week's bar, rising in turn; a week with 2+ workouts glows in the streak gradient. */
const Bar = ({
  index,
  count,
  paused,
  x,
  width,
  t,
}: {
  index: number;
  count: number;
  paused: boolean;
  x: number;
  width: number;
  t: SharedValue<number>;
}) => {
  const full = Math.max(6, (Math.min(count, 6) / 6) * BAR_H);
  const lit = count >= STREAK_MIN;
  const height = useDerivedValue(() => {
    const k = Math.min(Math.max((t.value - index * STAGGER) / RISE, 0), 1);
    return full * easeOut(k);
  });
  const y = useDerivedValue(() => GLOW + BAR_H - height.value);
  return (
    <Group>
      {lit && (
        <RoundedRect x={x} y={y} width={width} height={height} r={4} color={PINK} opacity={0.55}>
          <BlurMask blur={6} style="normal" />
        </RoundedRect>
      )}
      <RoundedRect
        x={x}
        y={y}
        width={width}
        height={height}
        r={4}
        color={lit ? PINK : paused ? PAUSED : "#3a3a39"}
      >
        {lit && (
          <LinearGradient start={vec(0, GLOW)} end={vec(0, GLOW + BAR_H)} colors={[PINK, ORANGE]} />
        )}
      </RoundedRect>
    </Group>
  );
};

/** The streak number in the gradient, counting up from 0, with a glow behind it (brighter on a record). */
const StreakNumber = ({
  value,
  record,
  c,
}: {
  value: number;
  record: boolean;
  c: SharedValue<number>;
}) => {
  const font = useFont(require("../../../assets/fonts/Rubik-Bold.ttf"), NUMBER_SIZE);
  const text = useDerivedValue(() => String(Math.round(value * easeOut(c.value))));
  const width = font ? font.measureText(String(value)).width + 2 * GLOW : 0;
  const baseline = NUMBER_H - 12;
  return (
    <Canvas
      style={{ width: Math.max(width, 60), height: NUMBER_H }}
      accessibilityLabel={`${value} weeks`}
    >
      {font && (
        <>
          <SkiaText
            x={GLOW}
            y={baseline}
            text={text}
            font={font}
            color={PINK}
            opacity={record ? 0.7 : 0.35}
          >
            <BlurMask blur={record ? 14 : 10} style="normal" />
          </SkiaText>
          <SkiaText x={GLOW} y={baseline} text={text} font={font}>
            <LinearGradient
              start={vec(GLOW, 0)}
              end={vec(width - GLOW, NUMBER_H)}
              colors={[ORANGE, PINK]}
            />
          </SkiaText>
        </>
      )}
    </Canvas>
  );
};

const weeksText = (n: number) => `${n} ${n === 1 ? "week" : "weeks"}`;

/**
 * The weekly streak: the current run counting up in a glowing gradient beside the record, and the
 * last 26 weeks as bars that rise one after another, streak weeks lit as one chain.
 */
export const StreakCard = ({
  workoutStarts,
  illness,
  away,
  now,
  onRecordPress,
  onYear,
}: {
  workoutStarts: string[];
  /** Sick and injured days pause the streak */
  illness: Outcome[];
  /** yyyy-MM-dd trip and busy days, which pause the streak too */
  away?: ReadonlySet<string>;
  now: Date;
  /** The record run's first and last Mondays, to show it in the heatmap */
  onRecordPress?: (from: Date, to: Date) => void;
  /** Opens the Training by year screen */
  onYear?: () => void;
}) => {
  const [width, setWidth] = useState(0);
  const reduceMotion = useReducedMotion();
  // Once per data change: the render after onLayout measures the width only
  const { current, longest, longestFrom, longestTo, counts, paused } = useMemo(() => {
    const streaks = weekStreaks(workoutStarts, now, STREAK_MIN, illness, away);
    const counts = weekCounts(workoutStarts, now, WEEKS);
    const ill = illWeeks(illness);
    const trips = away ? awayWeeks(away) : new Set<string>();
    const firstWeek = subWeeks(startOfWeek(now, { weekStartsOn: 1 }), WEEKS - 1);
    const paused = counts.map((_, i) => {
      const week = fmt(addDays(firstWeek, i * 7), "yyyy-MM-dd");
      return ill.has(week) || trips.has(week);
    });
    return { ...streaks, counts, paused };
  }, [workoutStarts, now, illness, away]);
  const thisWeek = counts[counts.length - 1];
  const record = current > 0 && current >= longest;

  const t = useSharedValue(0);
  const c = useSharedValue(0);
  useEffect(() => {
    const end = (WEEKS - 1) * STAGGER + RISE;
    if (reduceMotion) {
      t.value = end;
      c.value = 1;
      return;
    }
    t.value = 0;
    c.value = 0;
    t.value = withTiming(end, { duration: end, easing: Easing.linear });
    c.value = withTiming(1, { duration: COUNT, easing: Easing.linear });
  }, [current, reduceMotion, t, c]);

  const inner = width - 2 * GLOW;
  const barW = inner > 0 ? (inner - BAR_GAP * (WEEKS - 1)) / WEEKS : 0;

  return (
    <View className="bg-[#2c2c2b] rounded-2xl p-3.5">
      <View className="flex-row items-end justify-between">
        <View>
          <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
            Streak
          </P>
          <View style={{ marginLeft: -GLOW }}>
            <StreakNumber value={current} record={record} c={c} />
          </View>
          <P className="text-[13px] text-[#8e8e93]">weeks with {STREAK_MIN}+ workouts</P>
        </View>
        <Pressable
          className="items-end rounded-xl px-2 py-1 -mr-2 -mb-1 active:bg-[#3a3a39]"
          disabled={!longestFrom || !longestTo || !onRecordPress}
          onPress={() => longestFrom && longestTo && onRecordPress?.(longestFrom, longestTo)}
          accessibilityRole="button"
          accessibilityLabel={`Record ${longest} weeks. Show it in your training days`}
        >
          <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
            Record
          </P>
          <P className="text-[28px]" fontFamily="Rubik-Bold">
            {longest}
          </P>
          <P className="text-[13px] text-[#8e8e93]">
            {longestFrom ? `weeks · ${fmt(longestFrom, "MMM yyyy")} ›` : "weeks"}
          </P>
        </Pressable>
      </View>

      <View
        className="mt-3"
        style={{ marginHorizontal: -GLOW }}
        onLayout={e => setWidth(e.nativeEvent.layout.width)}
      >
        {barW > 0 && (
          <Canvas
            style={{ width, height: BAR_H + 2 * GLOW }}
            accessibilityLabel="Workouts per week, last 26 weeks"
          >
            {counts.map((n, i) => (
              <Bar
                key={i}
                index={i}
                count={n}
                paused={paused[i]}
                x={GLOW + i * (barW + BAR_GAP)}
                width={barW}
                t={t}
              />
            ))}
          </Canvas>
        )}
      </View>

      <View className="flex-row justify-between mt-1.5">
        <P className="text-[12px] text-[#6b6b6e]">Last 26 weeks</P>
        <P className="text-[12px]" style={{ color: thisWeek >= STREAK_MIN ? ORANGE : "#8e8e93" }}>
          This week {Math.min(thisWeek, STREAK_MIN)}/{STREAK_MIN}
        </P>
      </View>
      {paused.some((p, i) => p && counts[i] < STREAK_MIN) && (
        <View className="flex-row items-center gap-1.5 mt-1">
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: PAUSED }} />
          <P className="text-[12px] text-[#6b6b6e]">Sick or injured: streak paused</P>
        </View>
      )}
      {current > 0 && (
        <P className="text-[13px] mt-2" style={{ color: record ? ORANGE : "#a1a1a6" }}>
          {record
            ? "Your longest streak yet"
            : `${weeksText(longest - current)} to go to beat your record`}
        </P>
      )}
      {onYear && (
        <Pressable
          accessibilityRole="button"
          onPress={onYear}
          className="flex-row items-center mt-3 pt-3 border-t border-[#3a3a39] active:opacity-60"
        >
          <P className="flex-1 text-[15px]">Training by year</P>
          <Chevron />
        </Pressable>
      )}
    </View>
  );
};
