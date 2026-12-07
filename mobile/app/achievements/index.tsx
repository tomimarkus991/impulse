import { format } from "date-fns";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KIND_ORDER, KIND_TITLE, kindCards, unlockedCount } from "../../src/achievements/grid";
import { GoalSheet } from "../../src/components/achievements/GoalSheet";
import { P } from "../../src/components/P";
import { BadgeCard } from "../../src/components/badges/BadgeCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useAchievementsReload } from "../../src/hooks/useAchievements";
import { Icon } from "../../src/components/ui/Icon";

const RATIO = 1434 / 1024;

/** Spec 2.2: the last tile of Strength, which opens the New goal sheet. */
const AddGoalTile = ({ width, onPress }: { width: number; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel="Add a goal"
    onPress={onPress}
    style={{ width }}
  >
    <View
      className="items-center justify-center gap-1.5"
      style={{
        width,
        height: Math.round(width * RATIO),
        borderRadius: 14,
        borderWidth: 2,
        borderStyle: "dashed",
        borderColor: "#48484a",
      }}
    >
      <Icon name="add" size={28} color="#a1a1a6" />
      <P className="text-[13px] text-[#a1a1a6] text-center" fontFamily="Rubik-Medium">
        Add a goal
      </P>
    </View>
  </Pressable>
);

export default function AchievementsScreen() {
  const { data, reload } = useAchievementsReload();
  const [addingGoal, setAddingGoal] = useState(false);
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
          // Strength always shows, for its "+ Add a goal" tile
          if (!all.length && kind !== "strength") return null;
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
                {kindCards(all, kind).map(s => (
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
                {kind === "strength" && (
                  <AddGoalTile width={cardWidth} onPress={() => setAddingGoal(true)} />
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>
      {addingGoal && (
        <GoalSheet
          exercises={data.exercises}
          sets={data.sets}
          bands={data.bands}
          onClose={() => setAddingGoal(false)}
          onAdded={() => {
            setAddingGoal(false);
            reload();
          }}
        />
      )}
    </SafeAreaView>
  );
}
