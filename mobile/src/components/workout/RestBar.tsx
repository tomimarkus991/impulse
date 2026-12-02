import React from "react";
import { View } from "react-native";
import { formatRest } from "../../workout/formatTarget";
import { clearRestTimer, extendRestTimer } from "../../workout/restTimerStore";
import { useRestTimer } from "../../workout/useRestTimer";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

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
      <RealButton
        variant="neutral"
        size="pill"
        title="+30 s"
        onPress={() => extendRestTimer(30)}
      />
      <RealButton size="pill" title="Skip" onPress={() => clearRestTimer()} />
    </View>
  );
};
