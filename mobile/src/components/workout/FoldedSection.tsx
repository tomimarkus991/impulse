import React from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import type { Section } from "../../db/types";
import { SECTION_LABEL } from "../../workout/labels";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { SECTION_COLOR } from "./SectionTimesCard";

// Matches the cards' timeline gutter (ExerciseCard)
const GUTTER = 28;
const DOT_TOP = 24;

/**
 * A done section folded into one row: a check in the section's colour, its label, a grey summary
 * ("4 drills · 6 min") and a chevron. Tapping it opens the section.
 */
export const FoldedSection = ({
  section,
  summary,
  onOpen,
}: {
  section: Section;
  summary: string;
  onOpen: () => void;
}) => (
  <Animated.View
    entering={FadeIn.duration(280).delay(120).easing(Easing.out(Easing.cubic))}
    exiting={FadeOut.duration(180)}
    className="flex-row pb-3"
  >
    <View style={{ width: GUTTER, zIndex: 2 }}>
      <View
        className="absolute bottom-0 top-0 bg-[#3a3a39]"
        style={{ left: GUTTER / 2 - 1, width: 2 }}
      />
      <View
        className="absolute items-center justify-center"
        style={{ left: 0, width: GUTTER, top: DOT_TOP - 13, height: 26 }}
      >
        <Icon name="check-circle" size={26} color={SECTION_COLOR[section]} />
      </View>
    </View>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${SECTION_LABEL[section]} done, ${summary}`}
      accessibilityHint="Opens the section"
      onPress={onOpen}
      className="flex-row items-center flex-1 gap-3 px-4 ml-1 h-12 rounded-[18px] bg-[#222221]"
    >
      <P
        className="text-[13px] uppercase tracking-wider"
        fontFamily="Rubik-SemiBold"
        style={{ color: SECTION_COLOR[section] }}
      >
        {SECTION_LABEL[section]}
      </P>
      <P className="flex-1 text-[15px] text-[#8e8e93]" numberOfLines={1}>
        {summary}
      </P>
      <Icon name="chevron-down" size={18} color="#8e8e93" />
    </Pressable>
  </Animated.View>
);
