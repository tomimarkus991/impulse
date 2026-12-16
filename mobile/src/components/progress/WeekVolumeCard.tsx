import { Icon } from "../ui/Icon";
import { addWeeks, differenceInCalendarWeeks, format, startOfWeek } from "date-fns";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../../workout/labels";
import type { ProgressExercise, ProgressSet } from "../../workout/progress/types";
import type { TimerCredit } from "../../workout/progress/timerCredits";
import { weeklyVolume } from "../../workout/progress/weeklyVolume";
import { P } from "../P";
import { BalanceBar } from "./BalanceBar";

const patternName = (p: string) =>
  PATTERN_LABEL[p as Pattern] ?? p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, " ");

const Arrow = ({
  icon,
  label,
  enabled,
  onPress,
}: {
  icon: "chevron-left" | "chevron-right";
  label: string;
  enabled: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    disabled={!enabled}
    onPress={onPress}
    hitSlop={6}
    className="size-8 items-center justify-center rounded-lg bg-[#3a3a39]"
    style={{ opacity: enabled ? 1 : 0.3 }}
  >
    <Icon name={icon} size={16} color="#E5E5E7" />
  </Pressable>
);

const weekTitle = (offset: number, start: Date) =>
  offset === 0
    ? "This week"
    : offset === -1
      ? "Last week"
      : `Week of ${format(start, "d MMM yyyy")}`;

/**
 * A week's working sets per pattern, with a white tick at the 4-week average before it, then
 * that week's push / pull. Arrows page back to earlier weeks, as far as the first set.
 */
export const WeekVolumeCard = ({
  sets,
  exercises,
  credits,
  now,
}: {
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  credits: TimerCredit[];
  now: Date;
}) => {
  const [offset, setOffset] = useState(0);
  const first = sets.find(s => s.source !== "log");
  if (!first) return null;
  const shown = addWeeks(now, offset);
  const start = startOfWeek(shown, { weekStartsOn: 1 });
  const oldest = -differenceInCalendarWeeks(now, new Date(first.startedAt), { weekStartsOn: 1 });
  const { rows, push, pull } = weeklyVolume(sets, exercises, shown, credits);
  const scale = Math.max(...rows.flatMap(r => [r.thisWeek, r.avg]), 1);
  return (
    <View className="bg-[#2c2c2b] rounded-2xl p-3.5">
      <View className="flex-row items-center gap-2 mb-2.5">
        <Arrow
          icon="chevron-left"
          label="Earlier week"
          enabled={offset > oldest}
          onPress={() => setOffset(offset - 1)}
        />
        <P
          className="flex-1 text-[13px] text-[#8e8e93] uppercase text-center"
          style={{ letterSpacing: 0.8 }}
          numberOfLines={1}
        >
          {weekTitle(offset, start)} · sets
        </P>
        <Arrow
          icon="chevron-right"
          label="Later week"
          enabled={offset < 0}
          onPress={() => setOffset(offset + 1)}
        />
      </View>
      {!rows.length && (
        <P className="text-[14px] text-[#8e8e93] text-center py-3">No sets that week</P>
      )}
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
              {Number.isInteger(r.thisWeek) ? r.thisWeek : r.thisWeek.toFixed(1)}
            </P>
          </View>
        ))}
      </View>
      {rows.length > 0 && (
        <P className="text-[12px] text-[#6b6b6e] mt-2.5">| = average of the 4 weeks before</P>
      )}
      {rows.length > 0 && <BalanceBar push={push} pull={pull} />}
    </View>
  );
};
