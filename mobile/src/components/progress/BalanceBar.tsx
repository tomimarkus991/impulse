import React from "react";
import { View } from "react-native";
import { balanceAdvice } from "../../workout/progress/weeklyGuide";
import { P } from "../P";

/**
 * The shown week's push sets against pull sets, as the week card's last part. `withPlanned`: the
 * counts hold sets still planned, as the rows above do, and the line says so.
 */
export const BalanceBar = ({
  push,
  pull,
  past,
  withPlanned = false,
}: {
  push: number;
  pull: number;
  past: boolean;
  withPlanned?: boolean;
}) => {
  const total = push + pull;
  const advice = balanceAdvice(push, pull, past);
  const pushPct = total ? Math.round((push / total) * 100) : 0;
  return (
    <View className="mt-3 pt-3 border-t border-[#3a3a39]">
      {total ? (
        <>
          <View className="flex-row justify-between">
            <P
              className="text-[13px]"
              style={{ color: "#FF9F0A" }}
            >{`Push ${pushPct}% · ${push}`}</P>
            <P
              className="text-[13px]"
              style={{ color: "#64D2FF" }}
            >{`${pull} · Pull ${100 - pushPct}%`}</P>
          </View>
          <View className="mt-1.5">
            <View className="flex-row h-2.5 rounded-full overflow-hidden">
              <View style={{ flex: push, backgroundColor: "#FF9F0A" }} />
              <View style={{ flex: pull, backgroundColor: "#64D2FF" }} />
            </View>
            {/* The aim: at least as much pull as push */}
            <View
              className="absolute w-0.5 bg-white"
              style={{ top: -3, bottom: -3, left: "50%", marginLeft: -1 }}
            />
          </View>
          {advice && (
            <P className="text-[12px] text-[#6b6b6e] mt-1.5">
              | = aim: at least as much pull as push.{withPlanned ? " Planned sets count too." : ""}{" "}
              <P style={{ color: advice.even ? "#30D158" : "#FF9F0A" }}>{advice.text}</P>
            </P>
          )}
        </>
      ) : (
        <P className="text-[13px] text-[#a1a1a6]">No push or pull sets that week</P>
      )}
    </View>
  );
};
