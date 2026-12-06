import React, { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeOut,
  FadeOutLeft,
  FadeOutRight,
} from "react-native-reanimated";
import { MonthStrip } from "./calendar/MonthStrip";
import { P } from "./P";
import { Lip } from "./ui/Lip";

import Ionicons from "@expo/vector-icons/Ionicons";
import { format } from "date-fns";
import { router } from "expo-router";

interface WeekDayProps {
  text: string;
}

const WeekDay = ({ text }: WeekDayProps) => {
  return <P className="flex-1 text-center">{text}</P>;
};

interface Props {
  month: Date;
  /** Replaces the month title (the week view shows its date range) */
  title?: string;
  /** The Mon–Sun row for the month grid; the week view has its own weekday labels */
  showWeekdays?: boolean;
  /** Shown between the title row and the weekday row (the Week / Month switch) */
  accessory?: React.ReactNode;
  /** Previous / next arrows beside the title (the week view) */
  onPrev?: () => void;
  onNext?: () => void;
  /** Today's date beside the arrows; jumps to today's week or month */
  onToday?: () => void;
  /** The week or month offset; when it grows the title slides in from the right, else the left */
  step?: number;
  /** With these, tapping the title opens a month strip: the month shown, and where a pick goes */
  stripMonth?: Date;
  onPickMonth?: (month: Date) => void;
}

const EASE = Easing.out(Easing.cubic);

const StepButton = ({
  icon,
  label,
  onPress,
}: {
  icon: "chevron-back" | "chevron-forward";
  label: string;
  onPress: () => void;
}) => {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={6}
    >
      <Lip
        pressed={pressed}
        lip={3}
        sink={2}
        color={pressed ? "#4a4a49" : "#3a3a39"}
        lipColor="#1f1f1e"
        radius={10}
        height={36}
        width={36}
        faceStyle={{ alignItems: "center", justifyContent: "center" }}
      >
        <Ionicons name={icon} size={18} color="#E5E5E7" />
      </Lip>
    </Pressable>
  );
};

/** Today's date, e.g. "2 Dec", as a pressable chip like the arrows */
const TodayButton = ({ onPress }: { onPress: () => void }) => {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go to today"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={6}
    >
      <Lip
        pressed={pressed}
        lip={3}
        sink={2}
        color={pressed ? "#4a4a49" : "#3a3a39"}
        lipColor="#1f1f1e"
        radius={10}
        height={36}
        faceStyle={{ alignItems: "center", justifyContent: "center", paddingHorizontal: 12 }}
      >
        <P className="text-[14px]" fontFamily="Rubik-SemiBold">
          {format(new Date(), "d MMM")}
        </P>
      </Lip>
    </Pressable>
  );
};

export const DynamicHeader = ({
  month,
  title,
  showWeekdays = true,
  accessory,
  onPrev,
  onNext,
  onToday,
  step,
  stripMonth,
  onPickMonth,
}: Props) => {
  const [stripOpen, setStripOpen] = useState(false);
  const canPick = stripMonth != null && onPickMonth != null;
  const heading = title ?? format(month, "MMMM yy");
  // Direction of the last change: 1 forward, -1 back, 0 for a Week / Month switch (fade only)
  // (only the week view passes a title, so a change of `weekly` means the view switched)
  const weekly = title != null;
  const last = useRef({ heading, step, weekly, dir: 0 });
  if (last.current.heading !== heading) {
    const { step: prev, weekly: wasWeekly } = last.current;
    const dir = wasWeekly === weekly && step != null && prev != null ? Math.sign(step - prev) : 0;
    last.current = { heading, step, weekly, dir };
  }
  const { dir } = last.current;
  const entering = (dir > 0 ? FadeInRight : dir < 0 ? FadeInLeft : FadeIn)
    .duration(320)
    .easing(EASE);
  const exiting = (dir > 0 ? FadeOutLeft : dir < 0 ? FadeOutRight : FadeOut)
    .duration(220)
    .easing(EASE);
  return (
    <View className={accessory ? "pt-7 pb-3" : "h-28 pt-7"}>
      <View className="flex-row items-center justify-between mx-5 mb-3">
        {/* Old and new titles overlap while one slides out and the other slides in */}
        <Pressable
          className="flex-1 h-9 flex-row items-center"
          disabled={!canPick}
          onPress={() => setStripOpen(o => !o)}
          accessibilityRole="button"
          accessibilityLabel={canPick ? `${heading}, choose a month` : heading}
          accessibilityState={{ expanded: stripOpen }}
        >
          <View className="flex-1 h-9 overflow-hidden">
            <Animated.View
              key={heading}
              entering={entering}
              exiting={exiting}
              className="absolute inset-0 flex-row items-center gap-1"
            >
              <P className="text-2xl shrink" fontFamily="Rubik-SemiBold" numberOfLines={1}>
                {heading}
              </P>
              {canPick && (
                <Ionicons name={stripOpen ? "caret-up" : "caret-down"} size={11} color="#8e8e93" />
              )}
            </Animated.View>
          </View>
        </Pressable>
        {(onToday || (onPrev && onNext)) && (
          <View className="flex-row gap-2 mr-3">
            {onToday && <TodayButton onPress={onToday} />}
            {onPrev && onNext && (
              <>
                <StepButton icon="chevron-back" label="Previous week" onPress={onPrev} />
                <StepButton icon="chevron-forward" label="Next week" onPress={onNext} />
              </>
            )}
          </View>
        )}
        <View className="flex-row items-center gap-4">
          <Pressable
            accessibilityLabel="Settings"
            onPress={() => router.push("/settings")}
            hitSlop={10}
          >
            <Ionicons name="settings-outline" size={24} color="white" />
          </Pressable>
        </View>
      </View>
      {canPick && stripOpen && (
        <MonthStrip
          selected={stripMonth}
          onPick={m => {
            setStripOpen(false);
            onPickMonth(m);
          }}
        />
      )}
      {accessory && <View className="mx-5 mb-1">{accessory}</View>}
      {showWeekdays && (
        // Without the fixed height there is nothing for flex to fill, so size to the labels
        <View className={accessory ? "flex-row mt-2" : "flex-[7] flex-row mt-2"}>
          <WeekDay text="Mon" />
          <WeekDay text="Tue" />
          <WeekDay text="Wed" />
          <WeekDay text="Thu" />
          <WeekDay text="Fri" />
          <WeekDay text="Sat" />
          <WeekDay text="Sun" />
        </View>
      )}
    </View>
  );
};
