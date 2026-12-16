import { useLocalSearchParams } from "expo-router";
import React, { useMemo, useRef } from "react";
import { ScrollView, type ScrollViewInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TrainingDaysCard, type HeatFocus } from "../../src/components/progress/TrainingDaysCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useProgress } from "../../src/hooks/useProgress";

/** Training by year (spec 1.6); `from` / `to` (ISO) outline a run, e.g. the record streak */
export default function YearScreen() {
  const { from, to } = useLocalSearchParams<{ from?: string; to?: string }>();
  const { data } = useProgress();
  const scroll = useRef<ScrollViewInstance>(null);
  // Built once the data is in: the card ignores a focus older than 1.5 s (TrainingDaysCard.tsx:194)
  const focus = useMemo<HeatFocus | null>(
    () => (from && to ? { from: new Date(from), to: new Date(to), at: Date.now() } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data != null]
  );
  const now = useMemo(() => new Date(), []);
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Training by year" />
      <ScrollView ref={scroll} contentContainerClassName="px-4 pb-10">
        {data && (
          <TrainingDaysCard
            focus={focus}
            sets={data.sets}
            workoutStarts={data.workoutStarts}
            illness={data.illness}
            now={now}
            onReveal={y => scroll.current?.scrollTo({ y: y - 8, animated: true })}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
