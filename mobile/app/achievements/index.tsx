import { format } from "date-fns";
import { router } from "expo-router";
import React from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  groupStates,
  KIND_ORDER,
  KIND_TITLE,
  unlockedCount,
  visible,
} from "../../src/achievements/grid";
import { P } from "../../src/components/P";
import { BadgeCard } from "../../src/components/badges/BadgeCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useAchievements } from "../../src/hooks/useAchievements";

export default function AchievementsScreen() {
  const data = useAchievements();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 32 - 16) / 3);
  if (!data) return <SafeAreaView className="flex-1 bg-background" />;
  const { unlocked, total } = unlockedCount(data.states);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Achievements" backLabel="Progress" />
      <ScrollView contentContainerClassName="px-4 pb-10">
        <P className="text-[15px] text-[#a1a1a6] text-center mb-4">{`${unlocked} of ${total} unlocked`}</P>
        {KIND_ORDER.map(kind => {
          const all = data.states.filter(s => s.badge.kind === kind);
          if (!all.length) return null;
          const c = unlockedCount(all);
          return (
            <View key={kind} className="mb-6">
              <View className="flex-row justify-between mb-2.5">
                <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
                  {KIND_TITLE[kind]}
                </P>
                <P className="text-[13px] text-[#8e8e93]">{`${c.unlocked} / ${c.total}`}</P>
              </View>
              <View className="flex-row flex-wrap gap-2">
                {groupStates(visible(all)).map(s => (
                  <Pressable
                    key={s.badge.id}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({ pathname: "/achievements/[id]", params: { id: s.badge.id } })
                    }
                    style={{ width: cardWidth }}
                  >
                    <BadgeCard state={s} size="grid" width={cardWidth} />
                    <P className="text-[13px] mt-1.5" fontFamily="Rubik-Medium" numberOfLines={1}>
                      {s.badge.name}
                    </P>
                    <P className="text-[12px] text-[#8e8e93]" numberOfLines={1}>
                      {s.unlockedAt ? format(new Date(s.unlockedAt), "d MMM yyyy") : s.label}
                    </P>
                  </Pressable>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
