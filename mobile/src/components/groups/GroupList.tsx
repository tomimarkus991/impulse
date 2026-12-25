import React from "react";
import { Pressable, View } from "react-native";
import type { GroupSummary } from "../../db/exerciseGroups";
import { SECTION_LABEL, SECTIONS } from "../../workout/labels";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { cardLift } from "../ui/RealButton";
import { SheetScrollView } from "../ui/Sheet";

const PURPLE = "#BF5AF2";
const TILE = "rgba(191,90,242,0.18)";

const countText = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** "3 exercises · in 2 routines", or "· not in a routine yet" */
const usesText = (g: GroupSummary) =>
  `${countText(g.exerciseIds.length, "exercise")} · ${
    g.routineCount ? `in ${countText(g.routineCount, "routine")}` : "not in a routine yet"
  }`;

const GroupCard = ({
  group,
  names,
  onPress,
}: {
  group: GroupSummary;
  names: Map<string, string>;
  onPress: () => void;
}) => (
  <View className="rounded-[18px] bg-[#2c2c2b]" style={cardLift}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${group.name}, ${usesText(group)}`}
      onPress={onPress}
      className="flex-row items-center gap-3 px-3.5 py-3 rounded-[18px] active:opacity-70"
    >
      <View
        className="items-center justify-center rounded-[10px] size-[34px]"
        style={{ backgroundColor: TILE }}
      >
        <Icon name="group" size={20} color={PURPLE} />
      </View>
      <View className="flex-1">
        <P className="text-[17px]" fontFamily="Rubik-Medium" numberOfLines={1}>
          {group.name}
        </P>
        {group.exerciseIds.length > 0 && (
          <P className="text-sm text-[#E5E5E7]" numberOfLines={1}>
            {group.exerciseIds.map(id => names.get(id) ?? "Unknown exercise").join(", ")}
          </P>
        )}
        <P className="text-[13px] text-[#a1a1a6]" numberOfLines={1}>
          {usesText(group)}
        </P>
      </View>
      <Icon name="chevron-right" size={16} color="#6b6b70" />
    </Pressable>
  </View>
);

/**
 * Every group, by section in the routine's order, as cards. The exercise library and a routine's
 * exercise picker both show it, so it scrolls with a sheet's drag when it sits in one.
 */
export const GroupList = ({
  groups,
  names,
  onPress,
  empty,
}: {
  groups: GroupSummary[];
  /** Exercise names by id, for the line of exercises on each card */
  names: Map<string, string>;
  onPress: (groupId: string) => void;
  /** Shown in place of the one-line note when there are no groups (the Training tab's own) */
  empty?: React.ReactNode;
}) => {
  if (!groups.length)
    return (
      empty ?? (
        <P className="pt-6 px-4 text-base text-center text-[#a1a1a6]">
          No groups yet. Select rows in a routine and tap Group, or tap New.
        </P>
      )
    );
  return (
    <SheetScrollView contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
      {SECTIONS.map(section => {
        const inSection = groups.filter(g => g.section === section);
        if (!inSection.length) return null;
        return (
          <View key={section} className="gap-2.5">
            <P
              className="pt-2 text-[13px] uppercase tracking-wider text-[#a1a1a6]"
              accessibilityRole="header"
            >
              {SECTION_LABEL[section]}
            </P>
            {inSection.map(g => (
              <GroupCard key={g.id} group={g} names={names} onPress={() => onPress(g.id)} />
            ))}
          </View>
        );
      })}
    </SheetScrollView>
  );
};
