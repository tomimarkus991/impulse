import { router } from "expo-router";
import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { P } from "../../src/components/P";
import { BalanceBar } from "../../src/components/progress/BalanceBar";
import { ExerciseList } from "../../src/components/progress/ExerciseList";
import { LatestFeed } from "../../src/components/progress/LatestFeed";
import { LogResultSheet } from "../../src/components/progress/LogResultSheet";
import { RecordCards } from "../../src/components/progress/RecordCards";
import { WeekVolumeCard } from "../../src/components/progress/WeekVolumeCard";
import { RealButton } from "../../src/components/ui/RealButton";
import { useProgress } from "../../src/hooks/useProgress";

export default function ProgressScreen() {
  const { data, reload } = useProgress();
  const [logging, setLogging] = useState(false);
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
          contentContainerClassName="px-4 pb-24 gap-3"
          keyboardShouldPersistTaps="handled"
        >
          <RecordCards
            events={data.events}
            exercises={data.exercises}
            bandNames={data.bandNames}
            onOpen={open}
          />
          <LatestFeed
            events={data.events}
            exercises={data.exercises}
            bandNames={data.bandNames}
            now={now}
            onOpen={open}
            limit={4}
          />
          <WeekVolumeCard rows={data.volume.rows} />
          <BalanceBar push={data.volume.push} pull={data.volume.pull} />
          <ExerciseList
            best={data.best}
            exercises={data.exercises}
            bandNames={data.bandNames}
            now={now}
            onOpen={open}
          />
        </ScrollView>
      ) : null}
      {logging && (
        <LogResultSheet
          onClose={() => setLogging(false)}
          onSaved={() => {
            setLogging(false);
            reload();
          }}
        />
      )}
    </SafeAreaView>
  );
}
