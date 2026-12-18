import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";
import { Icon } from "../ui/Icon";

export const GROUP_PURPLE = "#BF5AF2";

/** One of the header's keys, the same size and look as a card's ↑ / ↓ keys */
const HeaderKey = ({
  label,
  disabled = false,
  onPress,
  children,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    disabled={disabled}
    onPress={onPress}
    hitSlop={{ top: 6, bottom: 6 }}
    className="items-center justify-center w-10 h-8 rounded-[9px] bg-[#3a3a39]"
    style={{ opacity: disabled ? 0.25 : 1 }}
  >
    {children}
  </Pressable>
);

/**
 * An exercise group's rows in a routine (spec 20, mockup option A): a purple frame with the
 * group's name, how many routines share it, arrows that move the whole block in its section and
 * a ⋯ key. The rows inside are the routine's own cards, whose arrows stay inside the group. The
 * ⋯ menu lives at screen level (PopoverMenu fills the screen), so the block only asks for it.
 */
export const GroupBlock = ({
  name,
  routineCount,
  canMoveUp,
  canMoveDown,
  onMove,
  onMenu,
  children,
}: {
  name: string;
  routineCount: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
  onMenu: () => void;
  children: React.ReactNode;
}) => (
  <View
    style={{
      borderWidth: 1.5,
      borderColor: "rgba(191,90,242,0.45)",
      backgroundColor: "rgba(191,90,242,0.07)",
      borderRadius: 22,
      padding: 8,
      gap: 6,
    }}
  >
    <View className="flex-row items-center gap-2 pl-1.5">
      <Icon name="group" size={18} />
      <P className="flex-1 text-[13px] text-[#a1a1a6]" numberOfLines={1}>
        <P className="text-[15px] text-white" fontFamily="Rubik-SemiBold">
          {name}
        </P>
        {` · in ${routineCount} ${routineCount === 1 ? "routine" : "routines"}`}
      </P>
      <HeaderKey label={`Move ${name} up`} disabled={!canMoveUp} onPress={() => onMove(-1)}>
        <Icon name="arrow-up" size={20} color="#E5E5E7" />
      </HeaderKey>
      <HeaderKey label={`Move ${name} down`} disabled={!canMoveDown} onPress={() => onMove(1)}>
        <Icon name="arrow-down" size={20} color="#E5E5E7" />
      </HeaderKey>
      <HeaderKey label={`${name} menu`} onPress={onMenu}>
        <Icon name="more" size={20} color="#E5E5E7" />
      </HeaderKey>
    </View>
    {children}
  </View>
);
