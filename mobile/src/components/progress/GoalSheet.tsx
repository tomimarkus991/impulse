import React from "react";
import { Pressable, View } from "react-native";
import { PATTERNS, type Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../../workout/labels";
import {
  GOALS,
  isPicked,
  modesOf,
  toggleGoal,
  WEEK_TARGET,
  withMode,
  type GoalId,
  type GoalSetting,
  type Mode,
} from "../../workout/progress/patternModes";
import { weekRangeText } from "../../workout/progress/weeklyGuide";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { Sheet, SheetScrollView } from "../ui/Sheet";
import { SlidingTabs } from "../ui/SlidingTabs";

// Arms and cardio have no range, so they have no mode to switch
const RANGED = PATTERNS.filter(p => WEEK_TARGET[p] != null);

const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: "focus", label: "Focus" },
  { value: "normal", label: "Normal" },
  { value: "maintain", label: "Maintain" },
];

const names = (ps: Pattern[]) => ps.map(p => PATTERN_LABEL[p]).join(", ");

const subtitle = (g: (typeof GOALS)[number]) => {
  if (g.id === "balanced") return "Every pattern at its normal range";
  if (g.id === "custom") return "Your own mix, set below";
  return [
    g.focus.length ? `Focus: ${names(g.focus)}` : null,
    g.maintain.length ? `Maintain: ${names(g.maintain)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
};

// A line more where a goal's name promises something the ranges don't do
const GOAL_NOTE: Partial<Record<GoalId, string>> = {
  legs: "Leg sets get more room. Runs themselves aren't counted",
};

/**
 * Picks the training goals, several at once, then shows each pattern's mode with a switch to
 * change one. It stays open after a pick, so the switches below show what the goals just set.
 */
export const GoalSheet = ({
  visible,
  goal,
  onChange,
  onClose,
}: {
  visible: boolean;
  goal: GoalSetting;
  onChange: (s: GoalSetting) => void;
  onClose: () => void;
}) => {
  const modes = modesOf(goal);
  return (
    <Sheet visible={visible} onClose={onClose} tall fill>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        What are you training for?
      </P>
      {/* The rows don't look multi-select on their own, so say it */}
      <P className="text-[13px] pt-1 pb-3" style={{ color: "#8E8E93" }}>
        Pick one or more
      </P>
      <SheetScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
          {GOALS.map((g, i) => {
            const current = isPicked(goal, g.id);
            return (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                accessibilityLabel={g.label}
                accessibilityState={{ selected: current }}
                onPress={() => onChange(toggleGoal(goal, g.id))}
                className="flex-row items-center gap-3 px-4 py-2.5 min-h-[52px] active:opacity-70"
                style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
              >
                <View className="flex-1">
                  <P className="text-[16px]" numberOfLines={1}>
                    {g.label}
                  </P>
                  <P className="text-[12px] text-[#8e8e93]">{subtitle(g)}</P>
                  {GOAL_NOTE[g.id] && (
                    <P className="text-[12px] text-[#8e8e93]">{GOAL_NOTE[g.id]}</P>
                  )}
                </View>
                {current && <Icon name="check" size={18} color="#0A84FF" />}
              </Pressable>
            );
          })}
        </View>
        <View className="gap-2">
          <P
            className="text-[13px] text-[#8e8e93] uppercase"
            style={{ letterSpacing: 0.8 }}
            fontFamily="Rubik-Medium"
          >
            Each pattern
          </P>
          {RANGED.map(p => (
            <View key={p} className="flex-row items-center gap-3">
              <View className="flex-1">
                <P className="text-[14px] text-[#c7c7cc]" numberOfLines={1}>
                  {PATTERN_LABEL[p]}
                </P>
                {/* The range the switch gives, so Focus and Maintain mean a number */}
                <P className="text-[12px] text-[#8e8e93]" numberOfLines={1}>
                  {weekRangeText(p, modes[p] ?? "normal")}
                </P>
              </View>
              <View className="w-[200px]">
                <SlidingTabs
                  options={MODE_OPTIONS}
                  value={modes[p] ?? "normal"}
                  onChange={m => onChange(withMode(goal, p, m))}
                  fontSize={12}
                />
              </View>
            </View>
          ))}
          <P className="text-[12px] text-[#8e8e93] pt-1">
            Focus adds sets, Maintain keeps just enough to hold your strength.
          </P>
        </View>
      </SheetScrollView>
      <View className="pt-3">
        <RealButton title="Done" onPress={onClose} />
      </View>
    </Sheet>
  );
};
