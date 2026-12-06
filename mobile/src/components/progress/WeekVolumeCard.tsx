import React from "react";
import { View } from "react-native";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../../workout/labels";
import type { PatternRow } from "../../workout/progress/weeklyVolume";
import { P } from "../P";
import { Label } from "./parts";

const patternName = (p: string) =>
  PATTERN_LABEL[p as Pattern] ?? p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, " ");

/** This week's working sets per pattern, with a white tick at the 4-week average. */
export const WeekVolumeCard = ({ rows }: { rows: PatternRow[] }) => {
  if (!rows.length) return null;
  const scale = Math.max(...rows.flatMap(r => [r.thisWeek, r.avg]), 1);
  return (
    <View className="bg-[#2c2c2b] rounded-2xl p-3.5">
      <Label left="This week · sets" right="| = 4 week average" />
      <View className="gap-2">
        {rows.map(r => (
          <View key={r.pattern} className="flex-row items-center gap-2">
            <P className="w-[112px] text-[14px] text-[#c7c7cc]" numberOfLines={1}>
              {patternName(r.pattern)}
            </P>
            <View className="flex-1 h-2.5 rounded-full bg-[#3a3a39]">
              <View
                className="absolute top-0 bottom-0 left-0 rounded-full bg-[#0A84FF]"
                style={{ width: `${(r.thisWeek / scale) * 100}%` }}
              />
              <View
                className="absolute w-0.5 bg-[#E5E5E7]"
                style={{ top: -3, bottom: -3, left: `${(r.avg / scale) * 100}%`, marginLeft: -1 }}
              />
            </View>
            <P className="w-[26px] text-[14px] text-right" fontFamily="Rubik-Medium">
              {r.thisWeek}
            </P>
          </View>
        ))}
      </View>
    </View>
  );
};
