import { format } from "date-fns";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { P } from "../../src/components/P";
import { Label } from "../../src/components/progress/parts";
import { ProgressChart, type ChartPoint } from "../../src/components/progress/ProgressChart";
import { AskSheet } from "../../src/components/ui/AskSheet";
import { RealButton } from "../../src/components/ui/RealButton";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { SlidingTabs } from "../../src/components/ui/SlidingTabs";
import { deleteResult } from "../../src/db/logResult";
import { useProgress } from "../../src/hooks/useProgress";
import { formatSet } from "../../src/workout/formatSet";
import {
  historySessions,
  illnessStarts,
  METRIC_LABEL,
  metricsFor,
  sessionPoints,
  type Metric,
} from "../../src/workout/progress/chart";
import { bestText, PR_LABEL, when } from "../../src/workout/progress/format";
import { PR_ORDER, type Best, type PrKind } from "../../src/workout/progress/records";
import { exerciseWeeks } from "../../src/workout/progress/weeklyVolume";

const round = (n: number) => Math.round(n * 10) / 10;
const VALUE_FORMAT: Record<Metric, (v: number) => string> = {
  load: v => `+${round(v)} kg`,
  reps: v => `${round(v)}`,
  time: v => `${round(v)} s`,
  band: v => `−${round(Math.abs(v))} kg`,
  volume: v => `${round(v)} sets`,
};

/** When a best was set; a "no band" best counts from when it began. */
const bestAt = (kind: PrKind, b: Best) => {
  if (kind === "load") return b.load?.at;
  if (kind === "reps") return b.reps?.at;
  if (kind === "hold") return b.hold?.at;
  return b.band && ("none" in b.band ? b.band.since : b.band.at);
};

const Card = ({ label, value, sub, yellow }: { label: string; value: string; sub: string; yellow?: boolean }) => (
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

export default function ExerciseProgressScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const { data, reload } = useProgress();
  const [picked, setPicked] = useState<Metric | null>(null);
  const [chartWidth, setChartWidth] = useState(0);
  const [askDelete, setAskDelete] = useState<string | null>(null);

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
    const points: ChartPoint[] =
      metric === "volume"
        ? exerciseWeeks(sets).map(w => ({ at: w.weekStart, value: w.count, pr: false, flag: false }))
        : sessionPoints(sets, metric, data.bands, prSetIds, flagWorkoutIds);

    const best = data.best.get(exerciseId);
    const kinds = best ? PR_ORDER.filter(k => bestAt(k, best)) : [];
    const sessions = historySessions(sets);
    const setsText = (s: (typeof sessions)[number]) =>
      s.sets.map(segs => formatSet(segs, exercise.kind, exercise.loadStyle, data.bandNames)).join(", ");
    const last = sessions.find(s => s.source !== "log");

    return (
      <ScrollView contentContainerClassName="px-4 pb-10 gap-3">
        <SlidingTabs
          options={metrics.map(m => ({ value: m, label: METRIC_LABEL[m] }))}
          value={metric}
          onChange={setPicked}
          fontSize={metrics.length > 3 ? 13 : 15}
        />
        <View
          className="bg-[#2c2c2b] rounded-2xl p-3"
          onLayout={e => setChartWidth(e.nativeEvent.layout.width - 24)}
        >
          <ProgressChart
            points={points}
            illness={illnessStarts(data.illness)}
            width={chartWidth}
            format={VALUE_FORMAT[metric]}
            whole={metric === "reps" || metric === "volume"}
          />
        </View>
        <View className="flex-row flex-wrap justify-between gap-y-2">
          {best &&
            kinds.map(k => (
              <Card
                key={k}
                label={PR_LABEL[k]}
                value={bestText(k, best, data.bandNames)}
                sub={
                  best.band && k === "band" && "none" in best.band
                    ? `since ${when(best.band.since, now)}`
                    : when(bestAt(k, best)!, now)
                }
                yellow={k === "load" && best.lastPrKind === "load"}
              />
            ))}
          {last && <Card label="Last time" value={setsText(last)} sub={when(last.startedAt, now)} />}
        </View>
        <View className="mt-2">
          <Label
            left="History"
            right={sessions.some(s => s.source === "log") ? "Hold a log row to delete it" : undefined}
          />
          {sessions.map(s => (
            <Pressable
              key={s.workoutId}
              disabled={s.source !== "log"}
              onLongPress={s.source === "log" ? () => setAskDelete(s.workoutId) : undefined}
              className="flex-row items-center gap-3 py-2.5 border-b border-[#3a3a39]"
            >
              <P className="w-[78px] text-[14px] text-[#8e8e93]">
                {format(new Date(s.startedAt), "EEE d MMM")}
              </P>
              <P className="flex-1 text-[14px]">{setsText(s)}</P>
              <View className="border border-[#3a3a39] rounded-md px-1.5">
                <P className="text-[11px] text-[#6b6b6e]">{s.source}</P>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title={exercise?.name ?? ""} />
      {body()}
      {askDelete && (
        <AskSheet
          title="Delete result?"
          body="It is removed from this exercise's history."
          onCancel={() => setAskDelete(null)}
        >
          <RealButton
            variant="danger"
            icon="trash-outline"
            title="Delete result"
            onPress={() => {
              const left = data?.sets.some(s => s.exerciseId === exerciseId && s.workoutId !== askDelete);
              deleteResult(askDelete);
              setAskDelete(null);
              // Its only result gone, the exercise has no progress left to show
              if (left) reload();
              else router.back();
            }}
          />
        </AskSheet>
      )}
    </SafeAreaView>
  );
}
