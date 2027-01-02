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
import { LinearGradient as Gradient } from "expo-linear-gradient";
import type { Outcome } from "../../workout/progress/chart";
import { awayWeeks, illWeeks, weekCounts, weekStreaks } from "../../workout/progress/overview";
import { MILESTONES, milestoneProgress } from "../../workout/progress/streakMilestones";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { Chevron } from "./parts";

/** Workouts a week that keep a streak going */
export const STREAK_MIN = 2;
const WEEKS = 12;
const ORANGE = "#FF8A1F";
const PINK = "#FF2E7E";
/** A sick or injured week: the streak pauses there */
const PAUSED = "rgba(255,69,58,0.55)";

/** Room around the number for the glow, which the canvas would clip into a hard-edged box */
const GLOW = 30;
const STAGGER = 70;
const RISE = 400;
const COUNT = 1200;

const CELL_GAP = 4;
/** A week's box is a little taller than wide */
const CELL_TALL = 1.35;
const EMPTY = "#3a3a39";
const GOLD = "#FFD60A";

const NUMBER_SIZE = 64;
const NUMBER_H = 70;

const easeOut = (k: number) => {
  "worklet";
  return 1 - (1 - k) ** 3;
};

/**
 * How strong a week's box is: faint for 1 workout (short of the streak), strong for 2, full for 3+.
 * One colour throughout, so more training simply reads as brighter.
 */
export const weekStrength = (count: number) =>
  count <= 0 ? 0 : count < STREAK_MIN ? 0.3 : count === STREAK_MIN ? 0.65 : 1;

/** One week's box, fading and rising into place in turn: the gradient, or red when paused. */
const Cell = ({
  order,
  x,
  w,
  h,
  strength,
  paused,
  t,
}: {
  order: number;
  x: number;
  w: number;
  h: number;
  strength: number;
  paused: boolean;
  t: SharedValue<number>;
}) => {
  const k = useDerivedValue(() =>
    easeOut(Math.min(Math.max((t.value - order * STAGGER) / RISE, 0), 1))
  );
  const top = useDerivedValue(() => (1 - k.value) * 6);
  const opacity = useDerivedValue(() => k.value * strength);
  return (
    <RoundedRect
      x={x}
      y={top}
      width={w}
      height={h}
      r={4}
      color={paused ? PAUSED : "#fff"}
      opacity={opacity}
    >
      {!paused && <LinearGradient start={vec(x, 0)} end={vec(x + w, h)} colors={[ORANGE, PINK]} />}
    </RoundedRect>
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
  const baseline = GLOW + NUMBER_H - 12;
  return (
    <Canvas
      style={{ width: Math.max(width, 60), height: NUMBER_H + 2 * GLOW }}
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
              start={vec(GLOW, GLOW)}
              end={vec(width - GLOW, GLOW + NUMBER_H)}
              colors={[ORANGE, PINK]}
            />
          </SkiaText>
        </>
      )}
    </Canvas>
  );
};

const weeksText = (n: number) => `${n} ${n === 1 ? "week" : "weeks"}`;

const Label = ({ children }: { children: string }) => (
  <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
    {children}
  </P>
);

/** This week's workouts toward the minimum: a gradient box with a tick for each one done. */
const ThisWeek = ({ count }: { count: number }) => {
  const done = Math.min(count, STREAK_MIN);
  const left = STREAK_MIN - done;
  return (
    <View
      className="items-center"
      accessibilityLabel={`This week ${done} of ${STREAK_MIN} workouts`}
    >
      <Label>This week</Label>
      <View className="flex-row gap-1.5 mt-1.5">
        {Array.from({ length: STREAK_MIN }, (_, i) =>
          i < done ? (
            <Gradient
              key={i}
              colors={[ORANGE, PINK]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              // Inline: the gradient view ignores NativeWind's centring classes
              style={{
                width: 22,
                height: 22,
                borderRadius: 7,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="check" size={16} color="#fff" />
            </Gradient>
          ) : (
            <View
              key={i}
              style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: EMPTY }}
            />
          )
        )}
      </View>
      <P className="text-[12px] mt-1.5" style={{ color: left === 0 ? ORANGE : "#8e8e93" }}>
        {left === 0 ? "Done this week" : `${left} more by Sun`}
      </P>
    </View>
  );
};

/** The next milestone with a bar from the previous one, and a badge for each milestone. */
const Milestones = ({ current }: { current: number }) => {
  const { next, toGo, progress, reached } = milestoneProgress(current);
  return (
    <View className="mt-4">
      <View className="flex-row justify-between items-baseline">
        {next === null ? (
          <P className="text-[14px]">Past every milestone</P>
        ) : (
          <P className="text-[14px] text-[#a1a1a6]">
            Next:{" "}
            <P className="text-[14px]" fontFamily="Rubik-Bold">
              {weeksText(next)}
            </P>
          </P>
        )}
        {next !== null && <P className="text-[13px] text-[#8e8e93]">{toGo} to go</P>}
      </View>
      <View className="mt-2 h-2 rounded-full overflow-hidden" style={{ backgroundColor: EMPTY }}>
        {progress > 0 && (
          <Gradient
            colors={[ORANGE, PINK]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 4 }}
          />
        )}
      </View>
      <View className="flex-row gap-1.5 mt-2.5">
        {MILESTONES.map(m => {
          const got = reached.includes(m);
          return (
            <View
              key={m}
              className="flex-1 items-center rounded-lg py-1"
              style={{ backgroundColor: got ? "rgba(255,214,10,0.1)" : "#232322" }}
              accessibilityLabel={`${weeksText(m)}${got ? ", reached" : ""}`}
            >
              <P
                className="text-[12px]"
                fontFamily="Rubik-SemiBold"
                style={{ color: got ? GOLD : "#636366" }}
              >
                {got ? `${m} ✓` : m}
              </P>
            </View>
          );
        })}
      </View>
    </View>
  );
};

/**
 * The weekly streak: the current run counting up in a glowing gradient beside this week's
 * workouts, the last 12 weeks as a grid that fills in week by week, the next milestone, and the
 * record.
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

  const cell = width > 0 ? (width - CELL_GAP * (WEEKS - 1)) / WEEKS : 0;
  const cellH = cell * CELL_TALL;

  return (
    <View className="bg-[#2c2c2b] rounded-2xl p-3.5">
      <View className="flex-row items-start justify-between">
        <View>
          <Label>Streak</Label>
          {/* The canvas spills past the number on every side, so the glow fades out to nothing */}
          <View style={{ marginLeft: -GLOW, marginVertical: -GLOW }} pointerEvents="none">
            <StreakNumber value={current} record={record} c={c} />
          </View>
          <P className="text-[13px] text-[#8e8e93]">weeks with {STREAK_MIN}+ workouts</P>
        </View>
        <ThisWeek count={thisWeek} />
      </View>

      <View className="mt-4" onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {cell > 0 && (
          <Canvas
            style={{ width, height: cellH }}
            accessibilityLabel="Workouts per week, last 12 weeks"
          >
            {counts.map((n, week) => {
              const x = week * (cell + CELL_GAP);
              // A paused week short of the minimum shows red at full strength, so the pause shows
              const pausedShort = paused[week] && n < STREAK_MIN;
              const strength = pausedShort ? 1 : weekStrength(n);
              return (
                <Group key={week}>
                  <RoundedRect x={x} y={0} width={cell} height={cellH} r={4} color={EMPTY} />
                  {strength > 0 && (
                    <Cell
                      order={week}
                      x={x}
                      w={cell}
                      h={cellH}
                      strength={strength}
                      paused={pausedShort}
                      t={t}
                    />
                  )}
                </Group>
              );
            })}
          </Canvas>
        )}
      </View>
      <View className="flex-row items-center mt-1.5">
        <P className="flex-1 text-[12px] text-[#6b6b6e]">Last 12 weeks</P>
        {/* The key: how strong a box is for 1, 2 and 3+ workouts */}
        <P className="text-[12px] text-[#6b6b6e] mr-1.5">1</P>
        {[1, 2, 3].map(n => (
          <View
            key={n}
            className="ml-1"
            style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: EMPTY }}
          >
            <Gradient
              colors={[ORANGE, PINK]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ flex: 1, borderRadius: 3, opacity: weekStrength(n) }}
            />
          </View>
        ))}
        <P className="text-[12px] text-[#6b6b6e] ml-1.5">3+</P>
      </View>
      {paused.some((p, i) => p && counts[i] < STREAK_MIN) && (
        <View className="flex-row items-center gap-1.5 mt-1">
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: PAUSED }} />
          <P className="text-[12px] text-[#6b6b6e]">Sick or injured: streak paused</P>
        </View>
      )}

      <Milestones current={current} />

      <Pressable
        className="self-start rounded-xl px-2 py-1 -ml-2 mt-3 active:bg-[#3a3a39]"
        disabled={!longestFrom || !longestTo || !onRecordPress}
        onPress={() => longestFrom && longestTo && onRecordPress?.(longestFrom, longestTo)}
        accessibilityRole="button"
        accessibilityLabel={`Record ${weeksText(longest)}. Show it in your training days`}
      >
        {record ? (
          <P className="text-[13px]" style={{ color: ORANGE }}>
            Your longest streak yet{longestFrom ? " ›" : ""}
          </P>
        ) : (
          <P className="text-[13px] text-[#a1a1a6]">
            Record {weeksText(longest)}
            {longestFrom ? ` · ${fmt(longestFrom, "MMM yyyy")} ›` : ""}
          </P>
        )}
      </Pressable>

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
