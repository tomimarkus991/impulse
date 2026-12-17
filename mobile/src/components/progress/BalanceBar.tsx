import React from "react";
import { View } from "react-native";
import { P } from "../P";

/** The shown week's push sets against pull sets, as the week card's last part */
export const BalanceBar = ({ push, pull }: { push: number; pull: number }) => {
  const total = push + pull;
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
          <View className="flex-row h-2.5 rounded-full overflow-hidden mt-1.5">
            <View style={{ flex: push, backgroundColor: "#FF9F0A" }} />
            <View style={{ flex: pull, backgroundColor: "#64D2FF" }} />
          </View>
        </>
      ) : (
        <P className="text-[13px] text-[#a1a1a6]">No push or pull sets that week</P>
      )}
    </View>
  );
};
