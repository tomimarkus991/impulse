import { router } from "expo-router";
import React, { useRef, useState } from "react";
import { ScrollView, type ScrollViewInstance, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { P } from "../../src/components/P";
import { WatchOutCard } from "../../src/components/guardrails/WatchOutCard";
import { ProgressTabCard } from "../../src/components/achievements/ProgressTabCard";
import { BalanceBar } from "../../src/components/progress/BalanceBar";
import { ExerciseList } from "../../src/components/progress/ExerciseList";
import { LatestFeed } from "../../src/components/progress/LatestFeed";
import { LogResultSheet } from "../../src/components/progress/LogResultSheet";
import { StreakCard } from "../../src/components/progress/StreakCard";
import { type HeatFocus, TrainingDaysCard } from "../../src/components/progress/TrainingDaysCard";
import { RecordCards } from "../../src/components/progress/RecordCards";
import { WeekVolumeCard } from "../../src/components/progress/WeekVolumeCard";
import { RealButton } from "../../src/components/ui/RealButton";
import { useGuardrails } from "../../src/hooks/useGuardrails";
import { useProgress } from "../../src/hooks/useProgress";

export default function ProgressScreen() {
  const { data, reload } = useProgress();
  const guardrails = useGuardrails();
  const [logging, setLogging] = useState(false);
  const [heatFocus, setHeatFocus] = useState<HeatFocus | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  // Where the exercise list starts in the scroll content
  const listY = useRef(0);
  // Where the training-by-year card starts, so a Record tap can scroll to its year
  const daysY = useRef(0);
  const open = (exerciseId: string) =>
    router.push({ pathname: "/progress/[exerciseId]", params: { exerciseId } });
  const now = new Date();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-row items-center justify-between px-4 pt-2 pb-3">
        <P className="text-[28px]" fontFamily="Rubik-SemiBold">
          Progress
        </P>
        <RealButton
          size="pill"
          icon="add"
          title="Log result"
          accessibilityLabel="Log result"
          onPress={() => setLogging(true)}
        />
      </View>
      {data && data.sets.length === 0 ? (
        <P className="px-4 text-[#a1a1a6]">Log a workout to see your progress here</P>
      ) : data ? (
        <ScrollView
          ref={scroll}
          contentContainerClassName="px-4 pb-24 gap-3"
          keyboardShouldPersistTaps="handled"
        >
          <RecordCards
            events={data.events}
            exercises={data.exercises}
            bandNames={data.bandNames}
            onOpen={open}
          />
          <WatchOutCard
            watched={guardrails.data?.watched ?? []}
            onOpen={key => router.push({ pathname: "/progress/warning/[key]", params: { key } })}
          />
          <ProgressTabCard />
          <LatestFeed
            events={data.events}
            exercises={data.exercises}
            bandNames={data.bandNames}
            now={now}
            onOpen={open}
            limit={4}
          />
          <StreakCard
            workoutStarts={data.workoutStarts}
            illness={data.illness}
            now={now}
            onRecordPress={(from, to) => setHeatFocus({ from, to, at: Date.now() })}
          />
          <View onLayout={e => (daysY.current = e.nativeEvent.layout.y)}>
            <TrainingDaysCard
              focus={heatFocus}
              sets={data.sets}
              workoutStarts={data.workoutStarts}
              illness={data.illness}
              now={now}
              onReveal={y => scroll.current?.scrollTo({ y: daysY.current + y - 8, animated: true })}
            />
          </View>
          <WeekVolumeCard sets={data.sets} exercises={data.exercises} now={now} />
          <BalanceBar push={data.volume.push} pull={data.volume.pull} />
          <View onLayout={e => (listY.current = e.nativeEvent.layout.y)}>
            <ExerciseList
              best={data.best}
              exercises={data.exercises}
              bandNames={data.bandNames}
              now={now}
              onOpen={open}
              // After the list's minHeight lands, so there is room to scroll that far
              onSearchFocus={() =>
                requestAnimationFrame(() => scroll.current?.scrollTo({ y: listY.current }))
              }
            />
          </View>
        </ScrollView>
      ) : null}
      {logging && (
        <LogResultSheet
          onClose={() => setLogging(false)}
          onSaved={() => {
            setLogging(false);
            reload();
            guardrails.reload();
          }}
        />
      )}
    </SafeAreaView>
  );
}
