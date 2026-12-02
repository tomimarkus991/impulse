import React, { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { P } from "./P";

import AntDesign from "@expo/vector-icons/AntDesign";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format } from "date-fns";
import { router } from "expo-router";
import { generateData } from "../db/generateData";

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
}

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
      className="items-center justify-center rounded-full size-9"
      style={{
        backgroundColor: pressed ? "#4a4a49" : "#3a3a39",
        borderBottomWidth: pressed ? 1 : 3,
        borderBottomColor: "#1f1f1e",
        transform: [{ translateY: pressed ? 2 : 0 }],
      }}
    >
      <Ionicons name={icon} size={18} color="#E5E5E7" />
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
}: Props) => {
  const heading = title ?? format(month, "MMMM yy");
  return (
    <View className={accessory ? "pt-7 pb-3" : "h-28 pt-7"}>
      <View className="flex-row items-center justify-between mx-5 mb-3">
        <Animated.View key={heading} entering={FadeIn.duration(200)} style={{ flex: 1 }}>
          <P className="text-2xl" fontFamily="Rubik-SemiBold" numberOfLines={1}>
            {heading}
          </P>
        </Animated.View>
        {onPrev && onNext && (
          <View className="flex-row gap-2 mr-4">
            <StepButton icon="chevron-back" label="Previous week" onPress={onPrev} />
            <StepButton icon="chevron-forward" label="Next week" onPress={onNext} />
          </View>
        )}
        {/* Dev-only: fills the calendar with generated test events */}
        <View className="flex-row items-center gap-4">
          {__DEV__ && (
            <Pressable
              onPress={async () => {
                await generateData(1, 2025);
              }}
            >
              <AntDesign name="question-circle" size={24} color="white" />
            </Pressable>
          )}
          <Pressable
            accessibilityLabel="Settings"
            onPress={() => router.push("/settings")}
            hitSlop={10}
          >
            <Ionicons name="settings-outline" size={24} color="white" />
          </Pressable>
        </View>
      </View>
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
