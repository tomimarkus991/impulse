import React from "react";
import { View } from "react-native";
import { P } from "../P";
import { Label } from "./parts";

/** This week's push sets against pull sets, as a two-colour bar. */
export const BalanceBar = ({ push, pull }: { push: number; pull: number }) => {
  const total = push + pull;
  const pushPct = total ? Math.round((push / total) * 100) : 0;
  return (
    <View className="bg-[#2c2c2b] rounded-2xl p-3.5">
      <Label left="Push / pull" right={total ? `${push} : ${pull}` : undefined} />
      {total ? (
        <>
          <View className="flex-row h-3.5 rounded-full overflow-hidden my-1.5">
            <View style={{ flex: push, backgroundColor: "#FF9F0A" }} />
            <View style={{ flex: pull, backgroundColor: "#64D2FF" }} />
          </View>
          <P className="text-[13px] text-[#a1a1a6]">
            Push {pushPct}% · Pull {100 - pushPct}%
          </P>
        </>
      ) : (
        <P className="text-[13px] text-[#a1a1a6]">No push or pull sets this week</P>
      )}
    </View>
  );
};
