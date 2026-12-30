import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

export const SKIP_HINT_TEXT = "Swipe a set left to skip it";

/**
 * Under the swipe-to-skip hint's row (roadmap 9 ③): "← Swipe a set left to skip it", and ✕ to stop
 * the hint. Coach marks' colours (hints/CoachMarkBubble): blue arrow and ✕, light grey text.
 */
export const SkipHintCaption = ({ onClose }: { onClose: () => void }) => (
  <View className="flex-row items-center gap-2 pt-1.5 pl-11 pr-1">
    <P className="flex-1 text-[13px] text-[#c7c7cc]">
      <P className="text-[#0A84FF]">← </P>
      {SKIP_HINT_TEXT}
    </P>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Hide the swipe tip"
      hitSlop={12}
      onPress={onClose}
    >
      <P className="text-[13px] text-[#0A84FF]">✕</P>
    </Pressable>
  </View>
);
