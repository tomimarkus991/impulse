import React from "react";
import { ScrollView, View } from "react-native";
import { GROUP_PURPLE } from "../templates/GroupBlock";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { cardLift, RealButton } from "../ui/RealButton";

const TILE = "rgba(191,90,242,0.18)";

/** The routine rows in the From a routine card: two picked, one not */
const SAMPLE_ROWS = [
  { name: "Plank", picked: true },
  { name: "Dead bug", picked: true },
  { name: "Squat", picked: false },
];

const Tile = ({ children, size = 34 }: { children: React.ReactNode; size?: number }) => (
  <View
    className="items-center justify-center"
    style={{ width: size, height: size, borderRadius: size > 40 ? 18 : 10, backgroundColor: TILE }}
  >
    {children}
  </View>
);

/**
 * The Training tab's Groups part with no groups yet: what a group is, and both ways to make one.
 * Start empty opens the same name sheet as the header's New; From a routine only shows the way.
 */
export const GroupsEmpty = ({ onNew }: { onNew: () => void }) => (
  <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
    <View className="items-center px-4 pt-5 pb-5">
      <Tile size={64}>
        <Icon name="group" size={36} color={GROUP_PURPLE} />
      </Tile>
      <P className="mt-3.5 text-xl" fontFamily="Rubik-SemiBold">
        No groups yet
      </P>
      <P className="mt-1.5 text-[15px] text-center text-[#a1a1a6] max-w-[280px]">
        Save exercises you often do together, then add them to routines in one tap.
      </P>
    </View>

    <View
      className="flex-row items-center gap-3 p-3.5 mb-3 rounded-[18px] bg-[#2c2c2b]"
      style={cardLift}
    >
      <Tile>
        <Icon name="group" size={20} color={GROUP_PURPLE} />
      </Tile>
      <View className="flex-1">
        <P className="text-[17px]" fontFamily="Rubik-Medium">
          Start empty
        </P>
        <P className="text-[13px] text-[#a1a1a6]">Name it, then add exercises</P>
      </View>
      <RealButton
        size="pillSm"
        icon="add"
        title="New"
        accessibilityLabel="New group"
        onPress={onNew}
      />
    </View>

    <View className="gap-3 p-3.5 rounded-[18px] bg-[#2c2c2b]" style={cardLift}>
      <View className="flex-row items-center gap-3">
        <Tile>
          <Icon name="presets" size={20} />
        </Tile>
        <View className="flex-1">
          <P className="text-[17px]" fontFamily="Rubik-Medium">
            From a routine
          </P>
          <P className="text-[13px] text-[#a1a1a6]">Select rows, then tap Group</P>
        </View>
      </View>
      {/* A picture of a routine's select bar, not a control: nothing in it can be tapped */}
      <View
        className="px-2.5 py-1.5 rounded-[12px] bg-[#232322]"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {SAMPLE_ROWS.map((row, i) => (
          <View
            key={row.name}
            className="flex-row items-center gap-2.5 h-[34px]"
            style={
              i < SAMPLE_ROWS.length - 1 ? { borderBottomWidth: 1, borderColor: "#2a2a29" } : null
            }
          >
            <Icon
              name={row.picked ? "checkbox" : "checkbox-empty"}
              size={18}
              color={row.picked ? "#0A84FF" : "#4a4a49"}
            />
            <P className="text-[15px]" style={row.picked ? null : { color: "#a1a1a6" }}>
              {row.name}
            </P>
          </View>
        ))}
        <View className="flex-row justify-end pt-2" pointerEvents="none">
          <RealButton size="pillSm" icon="group" title="Group" color={GROUP_PURPLE} />
        </View>
      </View>
    </View>
  </ScrollView>
);
