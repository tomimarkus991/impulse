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
import { dayTone, monthWeeks } from "../../utils/dayCalendar";
import { P } from "../P";
import { Icon } from "./Icon";

const BLUE = "#0A84FF";
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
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
  disabled,
  onPress,
}: {
  dir: -1 | 1;
  disabled?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    hitSlop={12}
    accessibilityRole="button"
    accessibilityLabel={dir < 0 ? "Previous month" : "Next month"}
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

/**
 * A month calendar for picking one day, `max` (default today) or earlier. Ported from gatherr's
 * create-page calendar (single-pick mode), with impulse's colours and later days disabled
 * instead of earlier ones.
 */
export const DayCalendar = ({
  value,
  max,
  onPick,
}: {
  value: Date;
  max?: Date;
  onPick: (d: Date) => void;
}) => {
  const today = new Date();
  const last = max ?? today;
  const still = useReducedMotion();
  const [month, setMonth] = useState(() => startOfMonth(value));
  const dir = useRef(0);
  const dirNow = useSharedValue(0);
  const go = (step: -1 | 1) => {
    dir.current = step;
    dirNow.value = step;
    setMonth(m => addMonths(m, step));
  };
  const key = month.toISOString();
  const moving = !still && dir.current !== 0;

  return (
    <View className="bg-[#2c2c2b] rounded-xl px-3 pt-4 pb-3 overflow-hidden">
      <View className="flex-row items-center justify-between mb-4 px-1">
        <Arrow dir={-1} onPress={() => go(-1)} />
        <Animated.View
          key={key}
          entering={moving ? FadeIn.duration(200) : undefined}
          className="flex-row gap-2"
        >
          <P className="text-[17px]">{SEASON[month.getMonth()]}</P>
          <P className="text-[17px]" fontFamily="Rubik-SemiBold">
            {format(month, "MMMM yyyy")}
          </P>
        </Animated.View>
        <Arrow dir={1} disabled={!isAfter(startOfMonth(last), month)} onPress={() => go(1)} />
      </View>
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
    </View>
  );
};
