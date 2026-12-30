import { format, isToday, isTomorrow } from "date-fns";
import React, { useMemo } from "react";
import { View } from "react-native";
import type { Outcome } from "../../workout/progress/chart";
import { weekStreaks } from "../../workout/progress/overview";
import type { PlannedSession } from "../../workout/progress/plannedVolume";
import type { TimerCredit } from "../../workout/progress/timerCredits";
import type { ProgressExercise, ProgressSet } from "../../workout/progress/types";
import { weeklyVolume } from "../../workout/progress/weeklyVolume";
import { P } from "../P";
import { STREAK_MIN } from "./StreakCard";

const num = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));

const dayWord = (d: Date) => (isToday(d) ? "Today" : isTomorrow(d) ? "Tmrw" : format(d, "EEE"));

const Cell = ({ value, label }: { value: string; label: string }) => (
  <View className="flex-1 rounded-xl bg-[#2c2c2b] px-3 py-2">
    <P className="text-[17px] text-[#f2f2f7]" fontFamily="Rubik-SemiBold" numberOfLines={1}>
      {value}
    </P>
    <P className="text-[11px] text-[#a1a1a6]" numberOfLines={1}>
      {label}
    </P>
  </View>
);

/**
 * The Week tab's top line: the weekly streak, this week's working sets, and the next routine on
 * the calendar from now on.
 */
export const SummaryStrip = ({
  workoutStarts,
  illness,
  away,
  sets,
  exercises,
  credits,
  planned,
  now,
}: {
  workoutStarts: string[];
  illness: Outcome[];
  away: ReadonlySet<string>;
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  credits: TimerCredit[];
  planned: PlannedSession[];
  now: Date;
}) => {
  const streak = useMemo(
    () => weekStreaks(workoutStarts, now, STREAK_MIN, illness, away).current,
    [workoutStarts, now, illness, away]
  );
  const weekSets = useMemo(
    () => weeklyVolume(sets, exercises, now, credits).rows.reduce((n, r) => n + r.thisWeek, 0),
    [sets, exercises, now, credits]
  );
  const next = useMemo(
    () =>
      planned
        .filter(s => s.kind === "event" && !s.skipped && Date.parse(s.start) >= now.getTime())
        .sort((a, b) => a.start.localeCompare(b.start))[0],
    [planned, now]
  );
  return (
    <View className="flex-row gap-2">
      <Cell value={num(streak)} label="weeks in a row" />
      <Cell value={num(weekSets)} label="sets this week" />
      {next ? (
        <Cell value={dayWord(new Date(next.start))} label={`${next.title ?? "Routine"} next`} />
      ) : (
        <Cell value="—" label="nothing planned" />
      )}
    </View>
  );
};
