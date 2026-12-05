import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeOut } from "react-native-reanimated";

import { READINESS } from "../../workout/readiness";
import { P } from "../P";

type Props = {
  onPick: (value: number) => void;
  onDismiss: () => void;
};

/** Asks "How do you feel today?" at the start of a workout: one tap on a face saves it, × skips. */
export const ReadinessCard = ({ onPick, onDismiss }: Props) => (
  <Animated.View exiting={FadeOut.duration(180)} className="rounded-[18px] bg-[#222221] p-3">
    <View className="flex-row items-center justify-between">
      <P className="text-[16px]" fontFamily="Rubik-SemiBold">
        How do you feel today?
      </P>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Not now"
        onPress={onDismiss}
        hitSlop={8}
      >
        <Ionicons name="close" size={20} color="#8e8e93" />
      </Pressable>
    </View>
    <View className="flex-row justify-between mt-2">
      {READINESS.map(r => (
        <Pressable
          key={r.value}
          accessibilityRole="button"
          accessibilityLabel={r.label}
          onPress={() => onPick(r.value)}
          className="items-center justify-center rounded-full size-[54px] bg-[#2c2c2b]"
        >
          <P className="text-[28px] leading-[34px]">{r.face}</P>
        </Pressable>
      ))}
    </View>
    <View className="flex-row justify-between px-1.5 mt-1">
      <P className="text-[11px] text-[#8e8e93]">{READINESS[0].label}</P>
      <P className="text-[11px] text-[#8e8e93]">{READINESS[4].label}</P>
    </View>
  </Animated.View>
);
