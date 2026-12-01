import React from "react";
import { Pressable, View } from "react-native";
import { formatRest } from "../../workout/formatTarget";
import { clearRestTimer, extendRestTimer } from "../../workout/restTimerStore";
import { useRestTimer } from "../../workout/useRestTimer";
import { P } from "../P";

export const RestBar = () => {
  const { timer, secondsLeft } = useRestTimer();
  if (!timer) return null;

  return (
    <View className="flex-row items-center gap-3 px-5 py-3 bg-[#1f2a3a]">
      <View className="flex-1">
        <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Rest</P>
        <P className="text-2xl" fontFamily="Rubik-SemiBold">
          {formatRest(secondsLeft)}
        </P>
      </View>
      <Pressable
        onPress={() => extendRestTimer(30)}
        className="items-center justify-center px-4 h-11 rounded-full bg-[#2c2c2b]"
      >
        <P className="text-base">+30 s</P>
      </Pressable>
      <Pressable
        onPress={() => clearRestTimer()}
        className="items-center justify-center px-4 h-11 rounded-full bg-primary"
      >
        <P className="text-base text-white" fontFamily="Rubik-SemiBold">
          Skip
        </P>
      </Pressable>
    </View>
  );
};
