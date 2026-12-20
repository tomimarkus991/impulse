import { addMonths, format, isAfter, isSameDay, startOfMonth } from "date-fns";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  type EntryAnimationsValues,
  type ExitAnimationsValues,
  FadeIn,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  YEARS_PER_PAGE,
  dayTone,
  firstYear,
  monthIsFuture,
  monthPick,
  monthWeeks,
  pageEndFor,
  yearPage,
} from "../../utils/dayCalendar";
import { P } from "../P";
import { Icon } from "./Icon";

const BLUE = "#0A84FF";
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const EASE = Easing.out(Easing.cubic);
const SEASON = ["⛄️", "⛄️", "🌸", "🌸", "🌸", "🌻", "🌻", "🌻", "🍂", "🍂", "🍂", "⛄️"];
const TONE_COLOR = { today: BLUE, outside: "#636366", future: "#48484a", plain: "#E5E5E7" };

/** The month grid slides 40% of its width in from the side it came from, fading in */
const slideIn = (dir: number) => (values: EntryAnimationsValues) => {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ translateX: dir * 0.4 * values.targetWidth }] },
    animations: {
      opacity: withTiming(1, { duration: 200 }),
      transform: [{ translateX: withTiming(0, { duration: 300, easing: EASE }) }],
    },
  };
};

/** …while the old one slides 40% out the other way. Read when it leaves, not when it came in */
const slideOut = (dirNow: SharedValue<number>) => (values: ExitAnimationsValues) => {
  "worklet";
  const dir = dirNow.value;
  return {
    initialValues: { opacity: 1, transform: [{ translateX: 0 }] },
    animations: {
      opacity: withTiming(0, { duration: 200 }),
      transform: [
        {
          translateX: withTiming(-dir * 0.4 * values.currentWidth, {
            duration: 300,
            easing: EASE,
          }),
        },
      ],
    },
  };
};

/** Header arrow that shrinks while pressed */
const Arrow = ({
  dir,
  label,
  disabled,
  onPress,
}: {
  dir: -1 | 1;
  label?: string;
  disabled?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    hitSlop={12}
    accessibilityRole="button"
    accessibilityLabel={label ?? (dir < 0 ? "Previous month" : "Next month")}
    style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.8 : 1 }] })}
  >
    <Icon
      name={dir < 0 ? "chevron-left" : "chevron-right"}
      size={24}
      color={disabled ? "#48484a" : "#E5E5E7"}
    />
  </Pressable>
);

/** One day: a blue circle grows behind it when it is picked */
const Day = ({
  day,
  month,
  today,
  max,
  picked,
  still,
  onPick,
}: {
  day: Date;
  month: Date;
  today: Date;
  max?: Date;
  picked: boolean;
  still: boolean;
  onPick: (d: Date) => void;
}) => {
  const tone = dayTone(day, month, today, max);
  const disabled = tone === "future";
  const grow = useSharedValue(picked ? 1 : 0);
  useEffect(() => {
    const to = picked ? 1 : 0;
    grow.value = still ? to : withTiming(to, { duration: 250, easing: EASE });
  }, [picked, still, grow]);
  const circle = useAnimatedStyle(() => ({
    opacity: grow.value,
    transform: [{ scale: grow.value }],
  }));
  return (
    <Pressable
      className="flex-1 h-10 items-center justify-center"
      disabled={disabled}
      onPress={() => onPick(day)}
      accessibilityRole="button"
      accessibilityLabel={format(day, "EEEE d MMMM yyyy")}
      accessibilityState={{ selected: picked, disabled }}
    >
      <Animated.View
        pointerEvents="none"
        className="absolute w-10 h-10 rounded-full"
        style={[{ backgroundColor: BLUE }, circle]}
      />
      <P
        className="text-[15px]"
        fontFamily="Rubik-Medium"
        style={{ color: picked ? "#FFFFFF" : TONE_COLOR[tone] }}
      >
        {day.getDate()}
      </P>
    </Pressable>
  );
};

/** The header's middle: tap it to switch between days, years and months */
const TitlePill = ({
  label,
  open,
  hint,
  onPress,
  children,
}: {
  label: string;
  open: boolean;
  hint: string;
  onPress: () => void;
  children: React.ReactNode;
}) => (
  <Pressable
    onPress={onPress}
    hitSlop={8}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityHint={hint}
    className="flex-row items-center gap-1.5 rounded-full bg-[#3a3a39] px-2.5 py-1 active:opacity-60"
  >
    {children}
    <Icon name={open ? "caret-up" : "caret-down"} size={16} color="#a1a1a6" />
  </Pressable>
);

/** A year or month in the 3-column grid: blue when picked, blue text when it's now */
const Cell = ({
  label,
  a11y,
  picked,
  now,
  disabled,
  onPress,
}: {
  label: string;
  a11y: string;
  picked: boolean;
  now: boolean;
  disabled: boolean;
  onPress: () => void;
}) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={a11y}
    accessibilityState={{ selected: picked, disabled }}
    className="flex-1 h-11 items-center justify-center rounded-xl active:opacity-60"
    style={{ backgroundColor: picked ? BLUE : disabled ? "transparent" : "#333332" }}
  >
    <P
      className="text-[15px]"
      fontFamily="Rubik-Medium"
      style={{ color: picked ? "#FFFFFF" : disabled ? "#48484a" : now ? BLUE : "#E5E5E7" }}
    >
      {label}
    </P>
  </Pressable>
);

/** Rows of 3 */
const Grid3 = ({ children }: { children: React.ReactNode[] }) => (
  <View className="gap-1.5">
    {Array.from({ length: Math.ceil(children.length / 3) }, (_, r) => (
      <View key={r} className="flex-row gap-1.5">
        {children.slice(r * 3, r * 3 + 3)}
      </View>
    ))}
  </View>
);

type Mode = "days" | "years" | "months";

/**
 * A month calendar for picking one day, `max` (default today) or earlier. Ported from gatherr's
 * create-page calendar (single-pick mode), with impulse's colours and later days disabled
 * instead of earlier ones. Tapping the month title jumps: pick a year, then a month.
 */
export const DayCalendar = ({
  value,
  max,
  minYear,
  onPick,
  onMonth,
}: {
  value: Date;
  max?: Date;
  /** The oldest year to offer when jumping; it goes back at least a full page of years anyway */
  minYear?: number;
  onPick: (d: Date) => void;
  /** Moving to another month picks a day in it (see monthPick) without closing anything */
  onMonth?: (d: Date) => void;
}) => {
  const today = new Date();
  const last = max ?? today;
  const lastYear = last.getFullYear();
  const first = firstYear(lastYear, minYear);
  const still = useReducedMotion();
  const [month, setMonth] = useState(() => startOfMonth(value));
  const [mode, setMode] = useState<Mode>("days");
  // The year whose months show, and the last year of the year page that shows
  const [year, setYear] = useState(value.getFullYear());
  const [pageEnd, setPageEnd] = useState(lastYear);
  const dir = useRef(0);
  const dirNow = useSharedValue(0);
  const go = (step: -1 | 1) => {
    dir.current = step;
    dirNow.value = step;
    const next = addMonths(month, step);
    setMonth(next);
    onMonth?.(monthPick(next, last));
  };
  const key = month.toISOString();
  const moving = !still && dir.current !== 0;
  const fade = still ? undefined : FadeIn.duration(200);

  const openYears = (y: number) => {
    setPageEnd(pageEndFor(y, lastYear));
    setMode("years");
  };
  const pickMonth = (m: number) => {
    // Jumping in place: no slide
    dir.current = 0;
    dirNow.value = 0;
    const next = new Date(year, m, 1);
    setMonth(next);
    setMode("days");
    onMonth?.(monthPick(next, last));
  };

  const header =
    mode === "days" ? (
      <>
        <Arrow dir={-1} onPress={() => go(-1)} />
        <Animated.View key={key} entering={moving ? FadeIn.duration(200) : undefined}>
          <TitlePill
            label={format(month, "MMMM yyyy")}
            hint="Pick another year and month"
            open={false}
            onPress={() => openYears(month.getFullYear())}
          >
            <P className="text-[17px]">{SEASON[month.getMonth()]}</P>
            <P className="text-[17px]" fontFamily="Rubik-SemiBold">
              {format(month, "MMMM yyyy")}
            </P>
          </TitlePill>
        </Animated.View>
        <Arrow dir={1} disabled={!isAfter(startOfMonth(last), month)} onPress={() => go(1)} />
      </>
    ) : mode === "years" ? (
      <>
        <Arrow
          dir={-1}
          label="Earlier years"
          disabled={pageEnd - YEARS_PER_PAGE < first}
          onPress={() => setPageEnd(e => e - YEARS_PER_PAGE)}
        />
        <TitlePill label="Pick a year" hint="Back to the days" open onPress={() => setMode("days")}>
          <P className="text-[17px]" fontFamily="Rubik-SemiBold">
            Pick a year
          </P>
        </TitlePill>
        <Arrow
          dir={1}
          label="Later years"
          disabled={pageEnd >= lastYear}
          onPress={() => setPageEnd(e => e + YEARS_PER_PAGE)}
        />
      </>
    ) : (
      <>
        <Arrow
          dir={-1}
          label="Previous year"
          disabled={year <= first}
          onPress={() => setYear(y => y - 1)}
        />
        <TitlePill
          label={String(year)}
          hint="Pick another year"
          open={false}
          onPress={() => openYears(year)}
        >
          <P className="text-[17px]" fontFamily="Rubik-SemiBold">
            {year}
          </P>
        </TitlePill>
        <Arrow
          dir={1}
          label="Next year"
          disabled={year >= lastYear}
          onPress={() => setYear(y => y + 1)}
        />
      </>
    );

  return (
    <View className="bg-[#2c2c2b] rounded-xl px-3 pt-4 pb-3 overflow-hidden">
      <View className="flex-row items-center justify-between mb-4 px-1">{header}</View>
      {mode === "years" && (
        <Animated.View key={`y${pageEnd}`} entering={fade}>
          <Grid3>
            {yearPage(pageEnd).map(y => (
              <Cell
                key={y}
                label={String(y)}
                a11y={String(y)}
                picked={y === value.getFullYear()}
                now={y === today.getFullYear()}
                disabled={y < first || y > lastYear}
                onPress={() => {
                  setYear(y);
                  setMode("months");
                }}
              />
            ))}
          </Grid3>
        </Animated.View>
      )}
      {mode === "months" && (
        <Animated.View key={`m${year}`} entering={fade}>
          <Grid3>
            {MONTHS.map((m, i) => (
              <Cell
                key={m}
                label={m}
                a11y={`${format(new Date(year, i, 1), "MMMM")} ${year}`}
                picked={year === value.getFullYear() && i === value.getMonth()}
                now={year === today.getFullYear() && i === today.getMonth()}
                disabled={monthIsFuture(year, i, last)}
                onPress={() => pickMonth(i)}
              />
            ))}
          </Grid3>
        </Animated.View>
      )}
      {mode === "days" && (
        <>
          <View className="flex-row mb-2">
            {WEEKDAYS.map((w, i) => (
              <P key={i} className="flex-1 text-center text-[#a1a1a6]" fontFamily="Rubik-SemiBold">
                {w}
              </P>
            ))}
          </View>
          <Animated.View
            key={key}
            entering={moving ? slideIn(dir.current) : undefined}
            exiting={moving ? slideOut(dirNow) : undefined}
            className="gap-0.5"
          >
            {monthWeeks(month).map(week => (
              <View key={week[0].toISOString()} className="flex-row gap-0.5">
                {week.map(day => (
                  <Day
                    key={day.toISOString()}
                    day={day}
                    month={month}
                    today={today}
                    max={last}
                    picked={isSameDay(day, value)}
                    still={still}
                    onPick={onPick}
                  />
                ))}
              </View>
            ))}
          </Animated.View>
        </>
      )}
    </View>
  );
};
