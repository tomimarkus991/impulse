import { format, startOfWeek } from "date-fns";
import { router } from "expo-router";
import React, { useRef, useState } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MetricChips } from "../progress/MetricChips";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { LadderCard } from "../progress/LadderCard";
import { LogResultSheet } from "../progress/LogResultSheet";
import { Label } from "../progress/parts";
import { ProgressChart, type ChartPoint } from "../progress/ProgressChart";
import { SettingsGrid } from "../progress/SettingsGrid";
import { CHANGE_UNIT, metricValueText, OPEN_GREY, SetList, TodayValue } from "../progress/TodayLine";
import { historySetLines } from "../../workout/progress/sheetLabels";
import { TendonPlanBlock } from "../progress/TendonPlanBlock";
import { AskSheet } from "../ui/AskSheet";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { ScreenHeader } from "../ui/ScreenHeader";
import { deleteResult } from "../../db/logResult";
import type { LoadStyle } from "../../db/types";
import { useProgress } from "../../hooks/useProgress";
import { getChartRange, setChartRange } from "../../settings/chartRange";
import { formatSetParts, readoutSet, splitLeadingReps } from "../../workout/formatSet";
import { formatSeconds } from "../../workout/formatTarget";
import { vsPrevious, type SetVs } from "../../workout/progress/historyCompare";
import { trendStyle } from "../ui/trend";
import {
  historySessions,
  illnessStarts,
  metricLabel,
  metricsFor,
  sessionPoints,
  type Metric,
  type Range,
} from "../../workout/progress/chart";
import { sessionContext, stalledWeeks } from "../../workout/progress/context";
import { bestText, oneRmText, PR_LABEL, when } from "../../workout/progress/format";
import { PR_ORDER, type Best, type PrKind } from "../../workout/progress/records";
import { settingsGrid } from "../../workout/progress/settingsGrid";
import { publishedToday, sessionValue, todayValues } from "../../workout/progress/todayEstimate";
import { changeOf } from "../../workout/progress/weeklyBars";
import { exerciseWeeks } from "../../workout/progress/weeklyVolume";
import { hasAnyValue, lowerIsHarder, settingAxisText, settingsText } from "../../workout/settings";
import { laddersFor } from "../../workout/progressions";

const round = (n: number) => Math.round(n * 10) / 10;
const VALUE_FORMAT: Record<Metric, (v: number, loadStyle: LoadStyle) => string> = {
  // Added kg for a bodyweight exercise ("est. +36 kg"), the total for a weighted one
  strength: (v, loadStyle) => `est. ${oneRmText(v, loadStyle)}`,
  // Unused on the chart, which formats it by the setting; a lower-is-harder number is stored negative
  setting: v => `${round(Math.abs(v))}`,
  load: v => `+${round(v)} kg`,
  reps: v => `${round(v)}`,
  total: v => `${round(v)} reps`,
  time: v => `${round(v)} s`,
  band: v => `−${round(Math.abs(v))} kg`,
  volume: v => `${round(v)} sets`,
};

const signed = (d: number, unit: string) =>
  `${d > 0 ? "+" : d < 0 ? "−" : "±"}${round(Math.abs(d))}${unit}`;
/** The change over the chart's range: "+1.5 kg", "−2 reps"; a band going down means less help */
const CHANGE_FORMAT: Record<Metric, (d: number) => string> = {
  strength: d => signed(Math.round(d), " kg"),
  setting: d => signed(d, ""),
  load: d => signed(d, " kg"),
  reps: d => signed(d, " reps"),
  total: d => signed(d, " reps"),
  time: d => signed(d, " s"),
  band: d => `${round(Math.abs(d))} kg ${d >= 0 ? "less" : "more"} band help`,
  volume: d => signed(d, " sets a week"),
};
const WEEK_MS = 7 * 86_400_000;

/** When a best was set; a "no band" best counts from when it began. */
const bestAt = (kind: PrKind, b: Best) => {
  if (kind === "load") return b.load?.at;
  if (kind === "setting") return b.setting?.at;
  if (kind === "reps") return b.reps?.at;
  if (kind === "hold") return b.hold?.at;
  return b.band && ("none" in b.band ? b.band.since : b.band.at);
};

const Card = ({
  label,
  value,
  sub,
  yellow,
}: {
  label: string;
  value: string;
  sub: string;
  yellow?: boolean;
}) => (
  <View className="bg-[#2c2c2b] rounded-xl px-3 py-2.5" style={{ width: "48.8%" }}>
    <P className="text-[12px] text-[#8e8e93]">{label}</P>
    <P
      className="text-[18px] my-0.5"
      // Set in style: a colour class loses to P's own text colour
      style={yellow ? { color: "#FFD60A" } : undefined}
      fontFamily="Rubik-SemiBold"
      numberOfLines={2}
    >
      {value}
    </P>
    <P className="text-[12px] text-[#8e8e93]">{sub}</P>
  </View>
);

type SetParts = {
  what: string;
  load: string;
  /** "notch 8", grey before what was done */ settings?: string;
};

/**
 * A session's sets, one per line: grey number, what was done, the load in its own column. With
 * `vs` (History), each set is coloured against the session before, as on the workout screen, and
 * the rest before it shows above it.
 */
const SetLines = ({ sets, vs }: { sets: SetParts[]; vs?: SetVs[] }) => (
  <View>
    {sets.map((set, i) => {
      const v = vs?.[i];
      const lead = v?.reps ? splitLeadingReps(set.what) : null;
      return (
        <View key={i}>
          {v?.rest != null && (
            <P className="text-[12px] text-[#8e8e93] pl-[26px] pt-0.5">
              <P style={trendStyle(v.restTrend)}>rested {formatSeconds(v.rest)}</P>
              {v.restLast != null ? ` · last time ${formatSeconds(v.restLast)}` : ""}
            </P>
          )}
          <View className="flex-row items-baseline gap-2.5 py-1">
            <P className="w-4 text-[13px] text-[#8e8e93]">{i + 1}</P>
            <P className="flex-1 text-[14px]">
              {!!set.settings && <P className="text-[#8e8e93]">{set.settings} · </P>}
              {lead ? (
                <>
                  <P style={trendStyle(v?.reps)} fontFamily="Rubik-SemiBold">
                    {lead.count}
                  </P>
                  {lead.rest}
                </>
              ) : (
                set.what
              )}
            </P>
            {!!set.load && (
              <P className="text-[14px]" style={trendStyle(v?.load)} fontFamily="Rubik-Medium">
                {set.load}
              </P>
            )}
          </View>
        </View>
      );
    })}
  </View>
);

/**
 * One exercise's progress: chart, records, ladders and history. The Progress tab's route shows it
 * as a screen; the finish page shows it in its own popup (`onClose`), as a route would open behind
 * that popup, so a ladder step there opens in place.
 */
export const ExerciseProgress = ({
  exerciseId: startId,
  onClose,
}: {
  exerciseId: string;
  /** In a popup: closes it, in place of going back */
  onClose?: () => void;
}) => {
  const [exerciseId, setExerciseId] = useState(startId);
  const leave = () => (onClose ? onClose() : router.back());
  const { data, reload } = useProgress();
  const [picked, setPicked] = useState<Metric | null>(null);
  const [chartWidth, setChartWidth] = useState(0);
  const [askDelete, setAskDelete] = useState<string | null>(null);
  const [logging, setLogging] = useState(false);
  const [range, setRange] = useState<Range>(getChartRange);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Where History and each of its rows sit, so a chart tap can scroll to a session
  const historyY = useRef(0);
  const rowY = useRef(new Map<string, number>());
  const [flash, setFlash] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pickRange = (r: Range) => {
    setRange(r);
    setChartRange(r);
  };

  const exercise = data?.exercises.get(exerciseId);
  const now = new Date();

  const body = () => {
    if (!data) return null;
    if (!exercise)
      return <P className="px-5 pt-6 text-[15px] text-[#8e8e93] text-center">Exercise not found</P>;
    const sets = data.sets.filter(s => s.exerciseId === exerciseId);
    const metrics = metricsFor(exercise, sets);
    const metric = picked && metrics.includes(picked) ? picked : metrics[0];

    const mine = data.events.filter(e => e.exerciseId === exerciseId);
    const prSetIds = new Set(mine.filter(e => e.type === "pr").map(e => e.setId));
    const flagWorkoutIds = new Set(mine.filter(e => e.type !== "pr").map(e => e.workoutId));
    const setById = new Map(sets.map(s => [s.setId, s]));
    const settings = exercise.settings ?? [];
    const firstSetting = settings[0];
    const points: ChartPoint[] =
      metric === "volume"
        ? exerciseWeeks(sets).map(w => ({
            at: w.weekStart,
            value: w.count,
            pr: false,
            flag: false,
            detail: `${w.count} ${w.count === 1 ? "set" : "sets"}`,
            id: w.weekStart,
          }))
        : sessionPoints(
            sets,
            metric,
            data.bands,
            prSetIds,
            flagWorkoutIds,
            exercise.loadStyle,
            settings
          ).map(p => {
            const best = setById.get(p.setId);
            return {
              ...p,
              id: p.workoutId,
              context: best ? sessionContext(best) : null,
              // The hold readout: the session's best set, and for strength the score it gave
              detail:
                metric === "total"
                  ? `${p.value} reps in ${sets.filter(s => s.workoutId === p.workoutId).length} sets`
                  : best
                    ? (metric === "setting" ? `${settingsText(settings, best.settings)} · ` : "") +
                      readoutSet(best.segments, exercise.kind, exercise.loadStyle, data.bandNames) +
                      (metric === "strength"
                        ? ` · ${VALUE_FORMAT.strength(p.value, exercise.loadStyle)}`
                        : "")
                    : undefined,
            };
          });
    // A workout running now: today's estimate, its logged sets plus each open row as its ✓ would
    // save it, as a dashed line to a hollow point and a Today row. Gone once the workout ends
    const today = publishedToday(exerciseId);
    const bodyweightKg =
      today?.bodyweightKg ??
      [...sets].reverse().find(s => s.bodyweightKg != null)?.bodyweightKg ??
      null;
    const tv = today
      ? todayValues({ ...today, bodyweightKg }, exerciseId, metric, exercise, data.bands)
      : null;
    const estimating = !!today && today.open.length > 0;
    const todayWeek = today
      ? startOfWeek(new Date(today.startedAt), { weekStartsOn: 1 }).toISOString()
      : null;
    // Volume is drawn by week: this week's sets so far, plus today's
    const estimateValue =
      tv?.estimate == null
        ? null
        : metric === "volume"
          ? (points.find(p => p.at === todayWeek)?.value ?? 0) + tv.estimate
          : tv.estimate;
    const estimate =
      today && estimateValue != null
        ? {
            at: metric === "volume" ? todayWeek! : today.startedAt,
            value: estimateValue,
            label: `today ${estimating ? "≈ " : ""}${metricValueText(metric, estimateValue)}`,
          }
        : null;
    // Two list settings: the setting metric is a grid in place of the line
    const grid = metric === "setting" ? settingsGrid(sets, settings) : null;

    const best = data.best.get(exerciseId);
    const kinds = best ? PR_ORDER.filter(k => bestAt(k, best)) : [];
    const sessions = historySessions(sets);
    const vs = vsPrevious(sessions, exercise.kind);
    const setParts = (s: (typeof sessions)[number]): SetParts[] =>
      s.sets.map((segs, i) => {
        const values = s.settings[i];
        return {
          ...formatSetParts(segs, exercise.kind, exercise.loadStyle, data.bandNames),
          ...(hasAnyValue(values, settings) ? { settings: settingsText(settings, values) } : {}),
        };
      });
    const last = sessions.find(s => s.source !== "log");
    const lastValue = last
      ? sessionValue(
          sets.filter(s => s.workoutId === last.workoutId),
          metric,
          exercise,
          data.bands
        )
      : null;
    const todayChange =
      tv?.estimate != null && lastValue != null
        ? changeOf(
            tv.estimate - lastValue,
            CHANGE_UNIT[metric],
            metric === "setting" && lowerIsHarder(firstSetting)
          )
        : null;
    const lastPr =
      mine
        .filter(e => e.type === "pr")
        .map(e => e.startedAt)
        .sort()
        .at(-1) ?? null;
    const stalled = stalledWeeks(lastPr, last?.startedAt ?? null, now);
    const linked = [...data.exercises.values()].map(e => ({
      ...e,
      archived: e.archived ?? false,
      progressions: e.progressions ?? null,
    }));
    const me = linked.find(e => e.id === exerciseId)!;
    const ladders = laddersFor(me, linked);
    // The full row the tendon plan sheet reads (regions, load step)
    const exerciseRow = data.exerciseRows.find(e => e.id === exerciseId);

    /** A chart tap: scroll History to that session (for a week, its newest session) and flash it */
    const jumpTo = (id: string) => {
      const week = metric === "volume" ? Date.parse(id) : null;
      const session =
        week == null
          ? sessions.find(s => s.workoutId === id)
          : sessions.find(s => {
              const t = Date.parse(s.startedAt);
              return t >= week && t < week + WEEK_MS;
            });
      const y = session && rowY.current.get(session.workoutId);
      if (!session || y == null) return;
      scrollRef.current?.scrollTo({ y: historyY.current + y - 8, animated: true });
      setFlash(session.workoutId);
      clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(null), 1500);
    };

    return (
      <ScrollView ref={scrollRef} contentContainerClassName="px-4 pb-10 gap-3">
        <View className="rounded-2xl overflow-hidden">
          <Picture exercise={{ ...exercise, image: exercise.image ?? null }} shape="square" />
        </View>
        <MetricChips
          options={metrics.map(m => ({ value: m, label: metricLabel(m, exercise) }))}
          value={metric}
          onChange={setPicked}
        />
        <View
          className="bg-[#2c2c2b] rounded-2xl p-3"
          onLayout={e => setChartWidth(e.nativeEvent.layout.width - 24)}
        >
          {grid ? (
            <SettingsGrid grid={grid} width={chartWidth} />
          ) : (
            <ProgressChart
              points={points}
              illness={illnessStarts(data.illness)}
              width={chartWidth}
              format={v =>
                metric === "setting" && firstSetting
                  ? settingAxisText(firstSetting, v)
                  : VALUE_FORMAT[metric](v, exercise.loadStyle)
              }
              whole={
                metric === "reps" ||
                metric === "total" ||
                metric === "volume" ||
                (metric === "setting" && firstSetting?.type === "list")
              }
              weekly={metric === "volume"}
              range={range}
              onRangeChange={pickRange}
              formatChange={
                // Charted as its rank: the change follows the numbers shown on the axis
                metric === "setting" && lowerIsHarder(firstSetting)
                  ? d => CHANGE_FORMAT.setting(-d)
                  : CHANGE_FORMAT[metric]
              }
              onPointPress={jumpTo}
              estimate={estimate}
            />
          )}
          {stalled != null && (
            <P className="text-[12px] mt-2" style={{ color: "#FF9F0A" }}>
              No PR in {stalled} weeks
            </P>
          )}
        </View>
        {today && tv?.estimate != null && (
          <View className="bg-[#2c2c2b] rounded-xl px-3 py-2.5 flex-row items-start gap-3">
            <P className="text-[14px]" fontFamily="Rubik-SemiBold">
              Today
            </P>
            {/* One set per line, logged ones white and open ones grey */}
            <SetList
              lines={historySetLines(
                [...today.logged, ...today.open].map(s => s.segments),
                exercise.kind,
                exercise.loadStyle,
                data.bandNames
              )}
              color={i => (i < today.logged.length ? undefined : OPEN_GREY)}
            />
            <TodayValue
              text={metricValueText(metric, tv.estimate)}
              estimating={estimating}
              change={todayChange}
            />
          </View>
        )}
        {(exercise.kind === "reps" || exercise.kind === "time") && (
          <View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setLogging(true)}
              className="flex-row items-center justify-center gap-2 rounded-2xl py-3.5 bg-[#2c2c2b] active:opacity-60"
              style={{ borderWidth: 1, borderStyle: "dashed", borderColor: "#6b6b6e" }}
            >
              <Icon name="add" size={18} color="#0A84FF" />
              <P className="text-[15px]" fontFamily="Rubik-SemiBold">
                Add a result from outside a workout
              </P>
            </Pressable>
            <P className="text-[12.5px] text-[#8e8e93] mt-1.5 px-1">
              A max test at the park counts for PRs and shows as a purple flag
            </P>
          </View>
        )}
        <View className="flex-row flex-wrap justify-between gap-y-2">
          {best &&
            kinds.map(k => (
              <Card
                key={k}
                label={PR_LABEL[k]}
                value={bestText(k, best, data.bandNames, exercise.settings ?? [])}
                sub={
                  best.band && k === "band" && "none" in best.band
                    ? `since ${when(best.band.since, now)}`
                    : when(bestAt(k, best)!, now)
                }
                yellow={k === "load" && best.lastPrKind === "load"}
              />
            ))}
        </View>
        {exerciseRow && <TendonPlanBlock exercise={exerciseRow} sets={sets} bands={data.bands} />}
        {ladders.map(l => (
          <LadderCard
            key={l.goal.id}
            steps={l.steps}
            currentId={exerciseId}
            sets={data.sets}
            now={now}
            onOpen={id =>
              onClose
                ? setExerciseId(id)
                : router.push({ pathname: "/progress/[exerciseId]", params: { exerciseId: id } })
            }
          />
        ))}
        {last && (
          <View className="bg-[#2c2c2b] rounded-xl px-3 py-2.5">
            <P className="text-[12px] text-[#8e8e93] mb-1">
              Last time · {when(last.startedAt, now)}
            </P>
            <SetLines sets={setParts(last)} />
          </View>
        )}
        <View className="mt-2" onLayout={e => (historyY.current = e.nativeEvent.layout.y)}>
          <Label
            left="History"
            right={
              sessions.some(s => s.source === "log") ? "Hold a log row to delete it" : undefined
            }
          />
          {sessions.map(s => (
            <Pressable
              key={s.workoutId}
              disabled={s.source !== "log"}
              onLongPress={s.source === "log" ? () => setAskDelete(s.workoutId) : undefined}
              onLayout={e => rowY.current.set(s.workoutId, e.nativeEvent.layout.y)}
              className="py-2.5 border-b border-[#3a3a39] -mx-2 px-2 rounded-lg"
              // The session a chart tap jumped to lights up for a moment
              style={{ backgroundColor: flash === s.workoutId ? "#2c2c2b" : undefined }}
            >
              <View className="flex-row items-center justify-between mb-0.5">
                <P className="text-[15px]" fontFamily="Rubik-SemiBold">
                  {format(new Date(s.startedAt), "EEE d MMM yyyy")}
                </P>
                <View className="border border-[#3a3a39] rounded-md px-1.5">
                  <P className="text-[11px] text-[#6b6b6e]">{s.source}</P>
                </View>
              </View>
              <SetLines sets={setParts(s)} vs={vs.get(s.workoutId)} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader
        title={exercise?.name ?? ""}
        onBack={
          onClose
            ? () => {
                onClose();
                return true;
              }
            : undefined
        }
      />
      {body()}
      {askDelete && (
        <AskSheet
          title="Delete result?"
          body="It is removed from this exercise's history."
          onCancel={() => setAskDelete(null)}
        >
          <RealButton
            variant="danger"
            icon="trash"
            title="Delete result"
            onPress={() => {
              const left = data?.sets.some(
                s => s.exerciseId === exerciseId && s.workoutId !== askDelete
              );
              deleteResult(askDelete);
              setAskDelete(null);
              // Its only result gone, the exercise has no progress left to show
              if (left) reload();
              else leave();
            }}
          />
        </AskSheet>
      )}
      {logging && (
        <LogResultSheet
          exerciseId={exerciseId}
          onClose={() => setLogging(false)}
          onSaved={() => {
            setLogging(false);
            reload();
          }}
        />
      )}
    </SafeAreaView>
  );
};
