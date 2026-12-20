import { format } from "date-fns";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { statusGroups, unlockedCount } from "../../src/achievements/grid";
import { LEVEL_NAME } from "../../src/achievements/levels";
import { toGo } from "../../src/achievements/toGo";
import type { BadgeState } from "../../src/achievements/types";
import { GoalSheet } from "../../src/components/achievements/GoalSheet";
import { P } from "../../src/components/P";
import { BadgeCard } from "../../src/components/badges/BadgeCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useAchievementsReload } from "../../src/hooks/useAchievements";
import { Icon } from "../../src/components/ui/Icon";

const open = (s: BadgeState) =>
  router.push({ pathname: "/achievements/[id]", params: { id: s.badge.id } });

const Heading = ({ left, right }: { left: string; right?: string }) => (
  <View className="flex-row justify-between mb-2.5">
    <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
      {left}
    </P>
    {!!right && <P className="text-[13px] text-[#8e8e93]">{right}</P>}
  </View>
);

/** A started badge: small card, name, a bar and what's left, the percent on the right. */
const ProgressRow = ({ state }: { state: BadgeState }) => {
  const pct = Math.round(state.progress * 100);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => open(state)}
      className="flex-row items-center gap-3 py-2.5 border-b border-[#2c2c2b]"
    >
      <BadgeCard state={state} size="thumb" width={32} />
      <View className="flex-1">
        <P className="text-[15px]" fontFamily="Rubik-Medium" numberOfLines={1}>
          {state.badge.name}
        </P>
        <View className="h-1.5 rounded-full bg-[#3a3a39] mt-1.5">
          <View className="h-1.5 rounded-full bg-[#0A84FF]" style={{ width: `${pct}%` }} />
        </View>
        <P className="text-[12px] text-[#8e8e93] mt-1" numberOfLines={1}>
          {`${toGo(state)} · ${LEVEL_NAME[state.badge.level]}`}
        </P>
      </View>
      <P
        className="text-[15px] w-11 text-right"
        fontFamily="Rubik-SemiBold"
        style={{ color: "#0A84FF" }}
      >
        {`${pct}%`}
      </P>
    </Pressable>
  );
};

const Grid = ({
  states,
  width,
  dates,
}: {
  states: BadgeState[];
  width: number;
  dates?: boolean;
}) => (
  <View className="flex-row flex-wrap gap-2">
    {states.map(s => (
      <Pressable
        key={s.badge.id}
        accessibilityRole="button"
        onPress={() => open(s)}
        style={{ width }}
      >
        <BadgeCard state={s} size="grid" width={width} />
        <P className="text-[13px] mt-1.5" fontFamily="Rubik-Medium" numberOfLines={1}>
          {s.badge.name}
        </P>
        {dates && s.unlockedAt && (
          <P className="text-[12px] text-[#8e8e93]" numberOfLines={1}>
            {format(new Date(s.unlockedAt), "d MMM yyyy")}
          </P>
        )}
      </Pressable>
    ))}
  </View>
);

/** How many started badges show before "Show all" */
const FIRST_ROWS = 5;

export default function AchievementsScreen() {
  const { data, reload } = useAchievementsReload();
  const [addingGoal, setAddingGoal] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [showLocked, setShowLocked] = useState(false);
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 32 - 16) / 3);
  if (!data) return <SafeAreaView className="flex-1 bg-background" />;
  const { unlocked, total } = unlockedCount(data.states);
  const groups = statusGroups(data.states);
  const rows = showAll ? groups.inProgress : groups.inProgress.slice(0, FIRST_ROWS);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Achievements" backLabel="Progress" />
      <ScrollView contentContainerClassName="px-4 pb-10">
        <P className="text-[15px] text-[#a1a1a6] text-center mb-4">{`${unlocked} of ${total} unlocked`}</P>

        <View className="mb-6">
          <Heading left={`In progress · ${groups.inProgress.length}`} right="closest first" />
          {rows.map(s => (
            <ProgressRow key={s.badge.id} state={s} />
          ))}
          {groups.inProgress.length > FIRST_ROWS && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowAll(!showAll)}
              className="py-2.5"
            >
              <P className="text-[14px]" style={{ color: "#0A84FF" }}>
                {showAll ? "Show less" : `Show all ${groups.inProgress.length}`}
              </P>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => setAddingGoal(true)}
            className="flex-row items-center gap-2 py-2.5"
          >
            <Icon name="add" size={18} color="#0A84FF" />
            <P className="text-[14px]" style={{ color: "#0A84FF" }}>
              Add a goal
            </P>
          </Pressable>
        </View>

        <View className="mb-6">
          <Heading left={`Unlocked · ${groups.unlocked.length}`} right="newest first" />
          <Grid states={groups.unlocked} width={cardWidth} dates />
        </View>

        {groups.locked.length > 0 && (
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showLocked }}
              onPress={() => setShowLocked(!showLocked)}
              className="flex-row items-center justify-between mb-2.5"
            >
              <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
                {`Locked · ${groups.locked.length}`}
              </P>
              <Icon name={showLocked ? "chevron-up" : "chevron-down"} size={16} color="#8e8e93" />
            </Pressable>
            {showLocked && <Grid states={groups.locked} width={cardWidth} />}
          </View>
        )}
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
