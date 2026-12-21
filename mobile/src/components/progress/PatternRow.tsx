import React from "react";
import { View } from "react-native";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../../workout/labels";
import type { Mode, WeekTarget } from "../../workout/progress/patternModes";
import { rangeText, targetStatus, type TargetStatus } from "../../workout/progress/weeklyGuide";
import type { PatternRow as Row } from "../../workout/progress/weeklyVolume";
import { P } from "../P";
import { ModeTag } from "./SuggestionCard";

const patternName = (p: string) =>
  PATTERN_LABEL[p as Pattern] ?? p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, " ");

const STATUS_COLOR: Record<TargetStatus, string> = {
  under: "#FF9F0A",
  in: "#30D158",
  over: "#FF9F0A",
};

/** The band's look: maintain is grey, because it's a floor to hold rather than a range to aim for */
export const BAND = {
  green: { fill: "#30D1582E", border: "#30D15899" },
  grey: { fill: "#FFFFFF14", border: "#FFFFFF55" },
};

/**
 * One pattern's line on the week card: its name and mode tag, the bar with the range band behind
 * it and a tick at the 4-week average, the week's sets coloured against the range, and the range.
 */
export const PatternRow = ({
  row,
  target: t,
  mode,
  scale,
}: {
  row: Row;
  target: WeekTarget | null;
  mode: Mode | undefined;
  scale: number;
}) => {
  const status = targetStatus(row.thisWeek, t, mode);
  const bandEnd = t ? (t.max ?? scale) : 0;
  const band = mode === "maintain" ? BAND.grey : BAND.green;
  return (
    <View className="flex-row items-center gap-2">
      {/* The tag goes under the name: beside it, the 112px column cut the name to "Horizo…" */}
      <View className="w-[112px] items-start gap-0.5">
        <P className="text-[14px] text-[#c7c7cc]" numberOfLines={1}>
          {patternName(row.pattern)}
        </P>
        <ModeTag mode={mode} />
      </View>
      <View className="flex-1 h-2.5 rounded-full bg-[#3a3a39]">
        {t && (
          // The suggested range, behind the bar
          <View
            className="absolute"
            style={{
              top: -4,
              bottom: -4,
              left: `${(t.min / scale) * 100}%`,
              width: `${((bandEnd - t.min) / scale) * 100}%`,
              backgroundColor: band.fill,
              borderLeftWidth: 1,
              borderRightWidth: t.max == null ? 0 : 1,
              borderStyle: "dashed",
              borderColor: band.border,
            }}
          />
        )}
        <View
          className="absolute top-0 bottom-0 left-0 rounded-full bg-[#0A84FF]"
          style={{ width: `${(row.thisWeek / scale) * 100}%` }}
        />
        <View
          className="absolute w-0.5 bg-[#E5E5E7]"
          style={{ top: -3, bottom: -3, left: `${(row.avg / scale) * 100}%`, marginLeft: -1 }}
        />
      </View>
      <P
        className="w-[26px] text-[14px] text-right"
        fontFamily="Rubik-Medium"
        style={status ? { color: STATUS_COLOR[status] } : undefined}
      >
        {Number.isInteger(row.thisWeek) ? row.thisWeek : row.thisWeek.toFixed(1)}
      </P>
      <P className="w-[34px] text-[11px] text-[#6b6b6e] text-right">{t ? rangeText(t) : ""}</P>
    </View>
  );
};
