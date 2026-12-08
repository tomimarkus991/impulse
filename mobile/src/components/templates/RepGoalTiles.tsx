import { Icon } from "../ui/Icon";
import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable, View } from "react-native";
import { goalHint, goalKeys, GOALS, type Goal, type GoalKind } from "../../workout/repGoal";
import { P } from "../P";
import { Lip } from "../ui/Lip";

const RADIUS = 12;

/** One goal: a lipped tile with the icon, the name and its range. */
const GoalTile = ({
  goal,
  unit,
  selected,
  onPress,
}: {
  goal: Goal;
  unit: string;
  selected: boolean;
  onPress: () => void;
}) => {
  const { min, max, label, icon, color } = GOALS[goal];
  const spoken = unit === "s" ? "seconds" : unit;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, selected }}
      accessibilityLabel={`${label}, ${min} to ${max} ${spoken}`}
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
            <Icon name={icon} size={30} />
            <P className="text-[14px] text-white" fontFamily="Rubik-Bold" numberOfLines={1}>
              {label}
            </P>
            <P className="text-[12px] text-[#a1a1a6]" numberOfLines={1}>
              {min}–{max} {unit}
            </P>
          </View>
        </Lip>
      )}
    </Pressable>
  );
};

/**
 * What an exercise trains: three goal tiles (reps, or hold seconds for a timed exercise), the selected goal's hint and the "Custom range"
 * link. The parent shows its own min / max rows under it while `customOpen`.
 */
export const RepGoalTiles = ({
  kind = "reps",
  selected,
  onPick,
  customOpen,
  onToggleCustom,
}: {
  kind?: GoalKind;
  /** null when none matches: a custom or mixed range */
  selected: Goal | null;
  onPick: (goal: Goal) => void;
  customOpen: boolean;
  onToggleCustom: () => void;
}) => (
  <View className="gap-3">
    <View className="flex-row gap-2" accessibilityRole="radiogroup">
      {goalKeys(kind).map(goal => (
        <GoalTile
          key={goal}
          goal={goal}
          unit={kind === "time" ? "s" : "reps"}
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
        <P className="text-[13px] text-[#E5E5E7]">{goalHint(selected ?? goalKeys(kind)[0])}</P>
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
      <Icon name={customOpen ? "chevron-down" : "chevron-right"} size={15} color="#0A84FF" />
    </Pressable>
  </View>
);
