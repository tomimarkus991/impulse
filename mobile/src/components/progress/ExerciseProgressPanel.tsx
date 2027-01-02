import { format } from "date-fns";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useProgress } from "../../hooks/useProgress";
import { getChartRange, setChartRange } from "../../settings/chartRange";
import { noProgress, RECENT_SESSIONS } from "../../workout/exerciseSheet";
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
import { bestWithToday, historyHeader, historySetLines } from "../../workout/progress/sheetLabels";
import { asProgress, todayValues, type TodaySets } from "../../workout/progress/todayEstimate";
import {
  CHANGE_COLOR,
  changeOf,
  weeklyBest,
  type ChangeTone,
} from "../../workout/progress/weeklyBars";
import type { SegmentDraft } from "../../workout/types";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { LogResultSheet } from "./LogResultSheet";
import { MetricChips } from "./MetricChips";
import { CHANGE_UNIT, metricValueText, OPEN_GREY, SetList } from "./TodayLine";
import { WeeklyBars } from "./WeeklyBars";

const GREY = "#a1a1a6";
const HEADER_GREY = "#8e8e93";

/** The best line reads counts first ("12 reps · +2.5 kg × 8"), as the question is "how many" */
const BEST_ORDER: PrKind[] = ["setting", "reps", "hold", "load", "band"];

/** The row's value, "≈" while sets are still open, and its change on the line under it */
const RowValue = ({
  text,
  estimating = false,
  change,
}: {
  text: string | null;
  estimating?: boolean;
  change: { text: string; tone: ChangeTone } | null;
}) => (
  <View className="items-end">
    {text != null && (
      <P className="text-[13px]" style={{ color: "#e5e5e7" }}>
        {estimating && <P style={{ color: GREY }}>≈ </P>}
        {text}
      </P>
    )}
    {change && (
      <P
        className="text-[12px]"
        fontFamily="Rubik-SemiBold"
        style={{ color: CHANGE_COLOR[change.tone] }}
      >
        {change.text}
      </P>
    )}
  </View>
);

/** What shows before the first finished session, with a way to log one from outside a workout */
const NoSessions = ({ canLog, onLog }: { canLog: boolean; onLog: () => void }) => (
  <View className="items-center gap-2 rounded-2xl bg-[#2c2c2b] px-5 py-6">
    <P className="text-[17px]" fontFamily="Rubik-SemiBold" accessibilityRole="header">
      No sessions yet
    </P>
    <P className="text-center text-[14px] leading-5" style={{ color: GREY }}>
      Finish a workout with this exercise and its chart and best sets show up here.
    </P>
    {canLog && (
      <View className="mt-2">
        <RealButton
          size="pillSm"
          variant="neutral"
          icon="add"
          title="Add a result"
          onPress={onLog}
        />
      </View>
    )}
  </View>
);

/**
 * An exercise's progress in brief, the exercise sheet's Progress page: the best, a bar per week,
 * today while a workout runs, and the last few sessions, with the full page a tap away. Works
 * from the id alone. While sets are still open, today counts as its estimate: the logged sets
 * plus each open row as its ✓ would save it. A fragment, laid out by the caller's scroll view.
 */
export const ExerciseProgressPanel = ({
  exerciseId,
  today,
  goal = null,
  onFullPage,
}: {
  exerciseId: string;
  /** This exercise's sets in the workout running now, logged and open; none outside a workout */
  today: TodaySets | null;
  /** The card's top rep target, drawn on the reps bars */
  goal?: number | null;
  /** Opens the full progress page; no link without it */
  onFullPage?: () => void;
}) => {
  // The same cached history the Progress tab reads, so opening the page runs no new query
  const { data, reload } = useProgress();
  const [picked, setPicked] = useState<Metric | null>(null);
  const [range, setRange] = useState<Range>(getChartRange);
  const [width, setWidth] = useState(0);
  const [logging, setLogging] = useState(false);

  if (!data) return null;
  const exercise = data.exercises.get(exerciseId);
  const canLog = exercise?.kind === "reps" || exercise?.kind === "time";
  const logSheet = logging && (
    <LogResultSheet
      exerciseId={exerciseId}
      onClose={() => setLogging(false)}
      onSaved={() => {
        setLogging(false);
        reload();
      }}
    />
  );
  const empty = (
    <>
      <NoSessions canLog={canLog} onLog={() => setLogging(true)} />
      {logSheet}
    </>
  );
  if (!exercise) return empty;

  // Today's workout counts only in the Today row, also once it is finished and in the history
  const sets = data.sets.filter(
    s => s.exerciseId === exerciseId && s.workoutId !== today?.workoutId
  );
  const metrics = metricsFor(exercise, sets);
  const metric = picked && metrics.includes(picked) ? picked : metrics[0];
  const now = new Date();
  const { kind, loadStyle } = exercise;
  const lines = (s: SegmentDraft[][]) => historySetLines(s, kind, loadStyle, data.bandNames);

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
  // Today's value, logged and estimated; bodyweight from the workout, else the last weighed
  const bodyweightKg =
    today?.bodyweightKg ??
    [...data.sets].reverse().find(s => s.bodyweightKg != null)?.bodyweightKg ??
    null;
  const tv = today
    ? todayValues({ ...today, bodyweightKg }, exerciseId, metric, exercise, data.bands)
    : { done: null, estimate: null };
  const sessions = historySessions(sets);
  if (noProgress(sessions.length, tv.estimate)) return empty;

  const estimating = !!today && today.open.length > 0 && tv.estimate != null;
  const withToday = (v: number | null) =>
    v == null || !today
      ? values
      : [...values, { at: today.startedAt, value: v, workoutId: today.workoutId }];
  const ranges = availableRanges(withToday(tv.estimate), now);
  // A remembered range with nothing in it for this exercise shows everything, as on the chart
  const shownRange = ranges.includes(range) ? range : "All";
  const bars = weeklyBest(inRange(withToday(tv.estimate), shownRange, now), metric);
  // This week's bar: dashed up to the estimate, filled up to what's logged
  const week = bars.at(-1);
  const estimate =
    estimating && week
      ? {
          done:
            weeklyBest(inRange(withToday(tv.done), shownRange, now), metric).find(
              b => b.weekStart === week.weekStart
            )?.value ?? null,
          label: `≈ ${metricValueText(metric, week.value)} this week`,
        }
      : null;
  const shownGoal = metric === "reps" && kind === "reps" ? goal : null;
  const nextRange = () => {
    const r = ranges[(ranges.indexOf(shownRange) + 1) % ranges.length];
    setRange(r);
    setChartRange(r);
  };

  // The stored bests count finished workouts only, so today's logged sets are counted here
  const settings = exercise.settings ?? [];
  const todayBest = bestWithToday(
    sets,
    today ? asProgress(today, exerciseId, today.logged) : [],
    data.bands,
    settings
  );
  const newToday = todayBest.newKinds.length > 0 || todayBest.first;
  const best = newToday ? todayBest.best : data.best.get(exerciseId);
  const beaten = todayBest.newKinds[0];
  const was =
    todayBest.was && beaten
      ? `was ${
          beaten === "reps" && todayBest.was.best.reps
            ? todayBest.was.best.reps.reps
            : bestText(beaten, todayBest.was.best, data.bandNames, settings)
        } · ${format(new Date(todayBest.was.at), "d MMM")}`
      : null;
  const header = historyHeader(metric);
  const bestLine = best
    ? BEST_ORDER.map(k => bestText(k, best, data.bandNames, settings))
        .filter(t => t !== "—")
        .join(" · ")
    : "";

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
      metric === "setting" && lowerIsHarder(settings[0])
    );
  };
  const last = sessions.find(s => s.source !== "log");
  const lastValue = last ? valueOf.get(last.workoutId) : undefined;
  const todayChange =
    tv.estimate != null && lastValue != null
      ? changeOf(
          tv.estimate - lastValue,
          CHANGE_UNIT[metric],
          metric === "setting" && lowerIsHarder(settings[0])
        )
      : null;

  return (
    <>
      <View className="flex-row items-baseline justify-between gap-3">
        <P className="text-[14px]" numberOfLines={1} style={{ flexShrink: 1 }}>
          <P style={{ color: GREY }}>Best </P>
          <P fontFamily="Rubik-SemiBold">{bestLine || "—"}</P>
          {newToday && <P style={{ color: CHANGE_COLOR.up }}> · new today</P>}
        </P>
        {was ? (
          <P className="text-[13px]" style={{ color: GREY }}>
            {was}
          </P>
        ) : (
          !newToday &&
          best?.lastPrAt && (
            <P className="text-[13px]" style={{ color: GREY }}>
              PR {format(new Date(best.lastPrAt), "d MMM")}
            </P>
          )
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
        <WeeklyBars
          bars={bars}
          width={width}
          metric={metric}
          goal={shownGoal}
          estimate={estimate}
        />
      </View>
      <View>
        <View className="flex-row items-baseline gap-3 pb-1.5 border-b border-[#3a3a39]">
          {[header.day, header.sets, header.value].map((t, i) => (
            <P
              key={i}
              className={
                i === 0 ? "w-[52px] text-[11px]" : i === 1 ? "flex-1 text-[11px]" : "text-[11px]"
              }
              fontFamily="Rubik-Medium"
              style={{ color: HEADER_GREY, letterSpacing: 0.8, textTransform: "uppercase" }}
            >
              {t}
            </P>
          ))}
        </View>
        {today && (
          <View className="flex-row items-start gap-3 py-2.5 border-b border-[#3a3a39]">
            <P className="w-[52px] text-[14px]" fontFamily="Rubik-SemiBold">
              Today
            </P>
            {/* Logged sets white, open ones grey */}
            <SetList
              lines={lines([...today.logged, ...today.open].map(s => s.segments))}
              color={i => (i < today.logged.length ? undefined : OPEN_GREY)}
            />
            {tv.estimate != null && (
              <RowValue
                text={metricValueText(metric, tv.estimate)}
                estimating={estimating}
                change={todayChange}
              />
            )}
          </View>
        )}
        {/* The last few sessions; the full page has every one */}
        {sessions.slice(0, RECENT_SESSIONS).map((s, i) => {
          const change = changeFor(i);
          const value = valueOf.get(s.workoutId);
          return (
            <View
              key={s.workoutId}
              className="flex-row items-start gap-3 py-2.5 border-b border-[#3a3a39]"
            >
              <P className="w-[52px] text-[14px]" style={{ color: GREY }}>
                {format(new Date(s.startedAt), "d MMM")}
              </P>
              <SetList lines={lines(s.sets)} color={() => GREY} />
              {(value != null || change) && (
                <RowValue
                  text={value != null ? metricValueText(metric, value) : null}
                  change={change}
                />
              )}
            </View>
          );
        })}
      </View>
      {onFullPage && (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open ${exercise.name}'s full progress page`}
          onPress={onFullPage}
          hitSlop={10}
          className="self-start active:opacity-60"
        >
          <P className="text-[15px]" fontFamily="Rubik-Medium" style={{ color: GREY }}>
            Full progress ›
          </P>
        </Pressable>
      )}
    </>
  );
};
