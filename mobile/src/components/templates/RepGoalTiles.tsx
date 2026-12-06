import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable, View } from "react-native";
import { goalHint, REP_GOAL_KEYS, REP_GOALS, type RepGoal } from "../../workout/repGoal";
import { P } from "../P";
import { Lip } from "../ui/Lip";

const RADIUS = 12;

/** One goal: a lipped tile with the emoji, the name and its range. */
const GoalTile = ({
  goal,
  selected,
  onPress,
}: {
  goal: RepGoal;
  selected: boolean;
  onPress: () => void;
}) => {
  const { min, max, label, emoji, color } = REP_GOALS[goal];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, selected }}
      accessibilityLabel={`${label}, ${min} to ${max} reps`}
      onPress={onPress}
      className="flex-1"
    >
      {({ pressed }) => (
        <Lip
          pressed={pressed}
          lip={4}
          sink={2}
          color="#2c2c2b"
          lipColor="#121212"
          radius={RADIUS}
          style={{
            shadowColor: "#000",
            shadowOpacity: 0.4,
            shadowRadius: 5,
            shadowOffset: { width: 0, height: 3 },
            elevation: pressed ? 1 : 4,
          }}
        >
          {/* The tint sits on an opaque face: a see-through face would show the lip through it */}
          <View
            className="items-center gap-0.5 px-1 py-2.5"
            style={{
              borderRadius: RADIUS,
              borderWidth: 2,
              borderColor: selected ? color : "transparent",
              backgroundColor: selected ? `${color}33` : "transparent",
            }}
          >
            <P className="text-[22px]">{emoji}</P>
            <P className="text-[14px] text-white" fontFamily="Rubik-Bold" numberOfLines={1}>
              {label}
            </P>
            <P className="text-[12px] text-[#a1a1a6]" numberOfLines={1}>
              {min}–{max} reps
            </P>
          </View>
        </Lip>
      )}
    </Pressable>
  );
};

/**
 * What a rep exercise trains: three goal tiles, the selected goal's hint and the "Custom range"
 * link. The parent shows its own min / max rows under it while `customOpen`.
 */
export const RepGoalTiles = ({
  selected,
  onPick,
  customOpen,
  onToggleCustom,
}: {
  /** null when none matches: a custom or mixed range */
  selected: RepGoal | null;
  onPick: (goal: RepGoal) => void;
  customOpen: boolean;
  onToggleCustom: () => void;
}) => (
  <View className="gap-3">
    <View className="flex-row gap-2" accessibilityRole="radiogroup">
      {REP_GOAL_KEYS.map(goal => (
        <GoalTile
          key={goal}
          goal={goal}
          selected={selected === goal}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onPick(goal);
          }}
        />
      ))}
    </View>
    {/* While the custom rows are open, a step onto a goal's range shows its hint: the box keeps
        its space when hidden, so the min / max rows under it don't jump */}
    {(selected || customOpen) && (
      <View
        className="px-3 py-2.5"
        style={{ backgroundColor: "#0A84FF1f", borderRadius: 10, opacity: selected ? 1 : 0 }}
        accessibilityElementsHidden={!selected}
        importantForAccessibility={selected ? "auto" : "no-hide-descendants"}
      >
        <P className="text-[13px] text-[#E5E5E7]">{goalHint(selected ?? REP_GOAL_KEYS[0])}</P>
      </View>
    )}
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: customOpen }}
      accessibilityLabel="Custom range"
      onPress={onToggleCustom}
      hitSlop={8}
      className="flex-row items-center self-start gap-0.5"
    >
      <P className="text-[15px] text-[#0A84FF]" fontFamily="Rubik-Medium">
        Custom range
      </P>
      <Ionicons name={customOpen ? "chevron-down" : "chevron-forward"} size={15} color="#0A84FF" />
    </Pressable>
  </View>
);
