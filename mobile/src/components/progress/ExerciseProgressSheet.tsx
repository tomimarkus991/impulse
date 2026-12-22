import { format } from "date-fns";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { toDraft, type SessionExercise } from "../../db/workoutSession";
import type { ExerciseKind, LoadStyle } from "../../db/types";
import { useProgress } from "../../hooks/useProgress";
import { getChartRange, setChartRange } from "../../settings/chartRange";
import { formatSet, formatSetParts } from "../../workout/formatSet";
import {
  availableRanges,
  historySessions,
  inRange,
  metricLabel,
  metricsFor,
  sessionPoints,
  type Metric,
  type Range,
} from "../../workout/progress/chart";
import { bestText } from "../../workout/progress/format";
import { lowerIsHarder } from "../../workout/settings";
import type { PrKind } from "../../workout/progress/records";
import { CHANGE_COLOR, changeOf, weeklyBest } from "../../workout/progress/weeklyBars";
import type { SegmentDraft } from "../../workout/types";
import { P } from "../P";
import { Sheet } from "../ui/Sheet";
import { RestBanner } from "../workout/WorkoutHero";
import { MetricChips } from "./MetricChips";
import { WeeklyBars } from "./WeeklyBars";

const GREY = "#a1a1a6";

/** The best line reads counts first ("12 reps · +2.5 kg × 8"), as the question is "how many" */
const BEST_ORDER: PrKind[] = ["setting", "reps", "hold", "load", "band"];

/** The unit after a session's change; counts read bare ("+2"), as the metric chip names them */
const CHANGE_UNIT: Record<Metric, string> = {
  setting: "",
  strength: " kg",
  load: " kg",
  reps: "",
  total: "",
  time: " s",
  band: "",
  volume: "",
};

/**
 * A session's sets on one line, as the progress screen writes them: "12 · 10 · 9 · +2.5 kg" when
 * every set had the same load, else each set with its own ("8 · +5 kg, 6 · +7.5 kg").
 */
const setsLine = (
  sets: SegmentDraft[][],
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  if (!sets.length) return "—";
  const parts = sets.map(s => formatSetParts(s, kind, loadStyle, bandNames));
  if (parts.every(p => p.load === parts[0].load)) {
    const whats = parts.map(p => p.what).join(" · ");
    return parts[0].load ? `${whats} · ${parts[0].load}` : whats;
  }
  return sets.map(s => formatSet(s, kind, loadStyle, bandNames)).join(", ");
};

/**
 * An exercise's progress over a workout, opened by the card's chart button: the best, a bar per
 * week, today and the last few sessions. A half-height sheet, so the workout and its rest timer
 * stay put underneath; the full page is one tap away.
 */
export const ExerciseProgressSheet = ({
  we,
  color,
  onClose,
}: {
  we: SessionExercise;
  /** The routine's colour, behind the rest countdown */
  color: string;
  onClose: () => void;
}) => {
  // The same cached history the Progress tab reads, so opening the sheet runs no new query
  const { data } = useProgress();
  const [picked, setPicked] = useState<Metric | null>(null);
  const [range, setRange] = useState<Range>(getChartRange);
  const [width, setWidth] = useState(0);
  const exerciseId = we.exerciseId;
  const exercise = data?.exercises.get(exerciseId);

  const openFullPage = () => {
    onClose();
    router.push({ pathname: "/progress/[exerciseId]", params: { exerciseId } });
  };

  const body = () => {
    if (!data || !exercise) return null;
    // This workout counts only in the Today row, also once it is finished and in the history
    const sets = data.sets.filter(s => s.exerciseId === exerciseId && s.workoutId !== we.workoutId);
    const metrics = metricsFor(exercise, sets);
    const metric = picked && metrics.includes(picked) ? picked : metrics[0];
    const now = new Date();
    const { kind, loadStyle } = exercise;
    const line = (s: SegmentDraft[][]) => setsLine(s, kind, loadStyle, data.bandNames);

    // Each session's value for the metric: volume counts its sets, as Volume counts sets a week
    const values: { at: string; value: number; workoutId: string }[] =
      metric === "volume"
        ? historySessions(sets)
            // Volume leaves log results out, as the progress screen's Volume does
            .filter(s => s.source !== "log")
            .map(s => ({ at: s.startedAt, value: s.sets.length, workoutId: s.workoutId }))
        : sessionPoints(
            sets,
            metric,
            data.bands,
            new Set(),
            new Set(),
            loadStyle,
            exercise.settings ?? []
          );
    const ranges = availableRanges(values, now);
    // A remembered range with nothing in it for this exercise shows everything, as on the chart
    const shownRange = ranges.includes(range) ? range : "All";
    const bars = weeklyBest(inRange(values, shownRange, now), metric);
    const goal = metric === "reps" && kind === "reps" && we.targetMax != null ? we.targetMax : null;
    const nextRange = () => {
      const r = ranges[(ranges.indexOf(shownRange) + 1) % ranges.length];
      setRange(r);
      setChartRange(r);
    };

    const best = data.best.get(exerciseId);
    const bestLine = best
      ? BEST_ORDER.map(k => bestText(k, best, data.bandNames, exercise.settings ?? []))
          .filter(t => t !== "—")
          .join(" · ")
      : "";

    const sessions = historySessions(sets);
    const valueOf = new Map(values.map(v => [v.workoutId, v.value]));
    /** Against the next older session that isn't a log result; log results aren't compared */
    const changeFor = (i: number) => {
      const s = sessions[i];
      if (s.source === "log") return null;
      const prev = sessions.slice(i + 1).find(p => p.source !== "log");
      const mine = valueOf.get(s.workoutId);
      const before = prev && valueOf.get(prev.workoutId);
      return changeOf(
        mine != null && before != null ? mine - before : null,
        CHANGE_UNIT[metric],
        // A lower-is-harder number is its rank: the change follows the numbers, not the rank
        metric === "setting" && lowerIsHarder(exercise.settings?.[0])
      );
    };
    const last = sessions.find(s => s.source !== "log");
    const today = we.sets.filter(s => !s.warmup && !s.skipped).map(s => toDraft(s).segments);

    return (
      <>
        <View className="flex-row items-baseline justify-between gap-3">
          <P className="text-[14px]" numberOfLines={1} style={{ flexShrink: 1 }}>
            <P style={{ color: GREY }}>Best </P>
            <P fontFamily="Rubik-SemiBold">{bestLine || "—"}</P>
          </P>
          {best?.lastPrAt && (
            <P className="text-[13px]" style={{ color: GREY }}>
              PR {format(new Date(best.lastPrAt), "d MMM")}
            </P>
          )}
        </View>
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <MetricChips
              options={metrics.map(m => ({ value: m, label: metricLabel(m, exercise) }))}
              value={metric}
              onChange={setPicked}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Range ${shownRange}, change`}
            onPress={nextRange}
            disabled={ranges.length < 2}
            className="rounded-[10px] px-2.5 py-2 bg-[#3a3a39] active:opacity-70"
          >
            <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: "#E5E5E7" }}>
              {shownRange}
            </P>
          </Pressable>
        </View>
        <View
          className="bg-[#2c2c2b] rounded-2xl p-3"
          onLayout={e => setWidth(e.nativeEvent.layout.width - 24)}
        >
          <WeeklyBars bars={bars} width={width} goal={goal} />
        </View>
        <View>
          <View className="flex-row items-baseline gap-3 py-2.5 border-b border-[#3a3a39]">
            <P className="w-[52px] text-[14px]" fontFamily="Rubik-SemiBold">
              Today
            </P>
            <P className="flex-1 text-[14px]" numberOfLines={1}>
              {line(today)}
            </P>
            {last && (
              <P className="text-[13px] shrink" numberOfLines={1} style={{ color: GREY }}>
                last: {line(last.sets)}
              </P>
            )}
          </View>
          {sessions.slice(0, 3).map((s, i) => {
            const change = changeFor(i);
            return (
              <View
                key={s.workoutId}
                className="flex-row items-baseline gap-3 py-2.5 border-b border-[#3a3a39]"
              >
                <P className="w-[52px] text-[14px]" style={{ color: GREY }}>
                  {format(new Date(s.startedAt), "d MMM")}
                </P>
                <P className="flex-1 text-[14px]" numberOfLines={2}>
                  {line(s.sets)}
                </P>
                {change && (
                  <P
                    className="text-[13px]"
                    fontFamily="Rubik-SemiBold"
                    style={{ color: CHANGE_COLOR[change.tone] }}
                  >
                    {change.text}
                  </P>
                )}
              </View>
            );
          })}
        </View>
      </>
    );
  };

  return (
    <Sheet visible onClose={onClose}>
      <RestBanner color={color} />
      <View className="flex-row items-center justify-between gap-3">
        <P className="text-[17px] flex-1" fontFamily="Rubik-SemiBold" numberOfLines={1}>
          {we.exercise.name}
        </P>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open ${we.exercise.name}'s full progress page`}
          onPress={openFullPage}
          hitSlop={10}
          className="active:opacity-60"
        >
          <P className="text-[15px]" style={{ color: GREY }}>
            Full page ›
          </P>
        </Pressable>
      </View>
      {body()}
    </Sheet>
  );
};
