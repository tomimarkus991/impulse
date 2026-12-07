import { Icon } from "./Icon";
import { router } from "expo-router";
import React, { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

export const ScreenHeader = ({
  title,
  right,
  onBack,
  backLabel,
}: {
  title: string;
  /** "‹ Progress": a text back button naming where it goes, instead of the round chevron */
  backLabel?: string;
  right?: ReactNode;
  /** Runs before leaving; return true to stay (it closed something inside the screen) */
  onBack?: () => boolean;
}) => (
  <View className="flex-row items-center gap-3 px-5 pt-4 pb-2">
    {backLabel ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Back to ${backLabel}`}
        onPress={() => {
          if (!onBack?.()) router.back();
        }}
        hitSlop={8}
        className="justify-center h-11 min-w-11 active:opacity-60"
      >
        <P className="text-[17px]" style={{ color: "#0A84FF" }} numberOfLines={1}>
          {`‹ ${backLabel}`}
        </P>
      </Pressable>
    ) : (
      <Pressable
        accessibilityLabel="Back"
        onPress={() => {
          if (!onBack?.()) router.back();
        }}
        className="items-center justify-center rounded-full size-11 bg-[#2c2c2b]"
      >
        <Icon name="chevron-left" size={20} color="#E5E5E7" />
      </Pressable>
    )}
    <P className="flex-1 text-xl text-center" fontFamily="Rubik-SemiBold" numberOfLines={1}>
      {title}
    </P>
    <View className="items-end min-w-11">{right}</View>
  </View>
);
