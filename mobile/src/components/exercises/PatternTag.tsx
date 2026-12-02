import React from "react";
import { View } from "react-native";
import type { Pattern } from "../../db/types";
import { PATTERN_COLOR, PATTERN_LABEL } from "../../workout/labels";
import { P } from "../P";

/** Colour + 20% alpha, for tinted tag backgrounds. */
export const tint = (hex: string, alpha = "33") => `${hex}${alpha}`;

/** The pattern's colour dot and name on a tint of the same colour. */
export const PatternTag = ({ pattern }: { pattern: Pattern }) => {
  const color = PATTERN_COLOR[pattern];
  return (
    <View
      className="flex-row items-center gap-1.5 h-6 px-2.5 rounded-full"
      style={{ backgroundColor: tint(color) }}
    >
      <View className="rounded-full size-2" style={{ backgroundColor: color }} />
      <P className="text-[12px]" fontFamily="Rubik-Medium" style={{ color }}>
        {PATTERN_LABEL[pattern]}
      </P>
    </View>
  );
};

/** A muted grey badge for secondary facts (kind, per side, load). */
export const MetaBadge = ({ label }: { label: string }) => (
  <View className="justify-center h-6 px-2.5 rounded-full bg-[#333332]">
    <P className="text-[12px] text-[#a1a1a6]">{label}</P>
  </View>
);
