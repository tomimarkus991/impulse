import { format } from "date-fns";
import { router } from "expo-router";
import React from "react";
import { SectionList, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { P } from "../../src/components/P";
import { LatestRow, Timeline } from "../../src/components/progress/LatestFeed";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useProgress } from "../../src/hooks/useProgress";
import type { ProgressEvent } from "../../src/workout/progress/records";

export default function LatestScreen() {
  const { data } = useProgress();
  const now = new Date();
  const open = (exerciseId: string) =>
    router.push({ pathname: "/progress/[exerciseId]", params: { exerciseId } });

  // Events are newest first, so months come out newest first too
  const sections: { title: string; data: ProgressEvent[] }[] = [];
  for (const e of data?.events ?? []) {
    if (!data?.exercises.has(e.exerciseId)) continue;
    const title = format(new Date(e.startedAt), "MMMM yyyy");
    const last = sections.at(-1);
    if (last?.title === title) last.data.push(e);
    else sections.push({ title, data: [e] });
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Latest" />
      <SectionList
        sections={sections}
        keyExtractor={e => e.setId}
        contentContainerClassName="px-4 pb-10"
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View className="pt-4 pb-2.5">
            <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
              {section.title}
            </P>
          </View>
        )}
        renderItem={({ item }) => (
          <Timeline>
            <LatestRow
              event={item}
              name={data!.exercises.get(item.exerciseId)!.name}
              settings={data!.exercises.get(item.exerciseId)!.settings ?? []}
              bandNames={data!.bandNames}
              now={now}
              onOpen={open}
            />
          </Timeline>
        )}
      />
    </SafeAreaView>
  );
}
