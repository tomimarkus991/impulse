import { format } from "date-fns";
import React, { useState } from "react";
import { View } from "react-native";
import type { Outcome } from "../../workout/progress/chart";
import { heatmap, illnessByYear, weekStreaks, type HeatDay } from "../../workout/progress/overview";
import type { ProgressSet } from "../../workout/progress/types";
import { P } from "../P";
import { Label } from "./parts";

const WEEKS = 26;
const GAP = 2;
/** Workouts a week that keep a streak going */
const STREAK_MIN = 2;

/** Grey for a rest day, faint blue for a workout without sets, then deeper blue with more sets */
const cellColor = (d: HeatDay) => {
  if (d.future) return "transparent";
  if (!d.workout) return "#3a3a39";
  if (d.sets === 0) return "rgba(10,132,255,0.3)";
  if (d.sets < 10) return "rgba(10,132,255,0.55)";
  if (d.sets < 20) return "rgba(10,132,255,0.8)";
  return "#0A84FF";
};

const Stat = ({ value, label }: { value: string; label: string }) => (
  <View className="flex-1">
    <P className="text-[20px]" fontFamily="Rubik-SemiBold">
      {value}
    </P>
    <P className="text-[12px] text-[#8e8e93]">{label}</P>
  </View>
);

const weeksText = (n: number) => `${n} ${n === 1 ? "week" : "weeks"}`;

/**
 * The last half year at a glance: a day-by-day heatmap of training, the weekly streak, and days
 * off sick or injured per year.
 */
export const OverviewCard = ({
  sets,
  workoutStarts,
  illness,
  now,
}: {
  sets: ProgressSet[];
  workoutStarts: string[];
  illness: Outcome[];
  now: Date;
}) => {
  const [width, setWidth] = useState(0);
  const weeks = heatmap(sets, workoutStarts, now, WEEKS);
  const streak = weekStreaks(workoutStarts, now, STREAK_MIN);
  const years = illnessByYear(illness);
  const cell = width > 0 ? (width - GAP * (WEEKS - 1)) / WEEKS : 0;
  const workouts = weeks.flat().filter(d => d.workout).length;

  // A month label over the column holding each month's 1st; the first label and each January
  // carry the year. The opening column gets one too unless a month starts right after it
  const starts = weeks.map(w => w.find(d => d.date.getDate() === 1) ?? null);
  const lead = starts.slice(0, 5).every(d => d == null) || starts[0] != null;
  let labelled = false;
  const months = weeks.map((w, i) => {
    const first = starts[i] ?? (i === 0 && lead ? w[0] : null);
    if (!first) return null;
    const year = !labelled || first.date.getMonth() === 0;
    labelled = true;
    return format(first.date, year ? "MMM yyyy" : "MMM");
  });

  return (
    <View className="bg-[#2c2c2b] rounded-2xl p-3.5">
      <Label left="Last 6 months" right={`${workouts} workouts`} />
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {cell > 0 && (
          <>
            <View className="h-4 mb-1">
              {months.map(
                (m, i) =>
                  m && (
                    <P
                      key={i}
                      className="absolute text-[10px] text-[#6b6b6e]"
                      style={{ left: i * (cell + GAP) }}
                      numberOfLines={1}
                    >
                      {m}
                    </P>
                  )
              )}
            </View>
            <View className="flex-row" style={{ gap: GAP }}>
              {weeks.map((w, i) => (
                <View key={i} style={{ gap: GAP }}>
                  {w.map(d => (
                    <View
                      key={d.date.toISOString()}
                      accessibilityLabel={`${format(d.date, "d MMM")}: ${d.workout ? `${d.sets} sets` : "rest"}`}
                      style={{ width: cell, height: cell, borderRadius: 2, backgroundColor: cellColor(d) }}
                    />
                  ))}
                </View>
              ))}
            </View>
          </>
        )}
      </View>
      <View className="flex-row mt-3.5 gap-3">
        <Stat value={weeksText(streak.current)} label={`Streak, ${STREAK_MIN}+ workouts a week`} />
        <Stat value={weeksText(streak.longest)} label="Longest streak" />
      </View>
      {years.length > 0 && (
        <View className="mt-3.5 gap-1.5">
          <P className="text-[12px] text-[#8e8e93]">Days off sick or injured</P>
          {years.map(y => (
            <View key={y.year} className="flex-row items-baseline gap-2.5">
              <P className="w-11 text-[14px] text-[#8e8e93]">{y.year}</P>
              <P className="text-[14px]" fontFamily="Rubik-Medium">
                {y.sick + y.injured} days
              </P>
              <P className="text-[12px] text-[#8e8e93]">
                {[y.injured && `${y.injured} injured`, y.sick && `${y.sick} sick`].filter(Boolean).join(" · ")}
              </P>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};
