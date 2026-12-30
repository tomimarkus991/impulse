import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";
import { Icon } from "../ui/Icon";

/**
 * On the Legs workout the first-launch Glutes goal filled: says the moves were picked for the
 * goal and are the user's to change. ✕ closes it for good.
 */
export const StarterNote = ({ onClose }: { onClose: () => void }) => (
  <View
    className="flex-row items-start gap-3 rounded-xl bg-[#1c1c1e] py-3 pl-4 pr-3"
    style={{ borderLeftWidth: 3, borderLeftColor: "#0A84FF" }}
  >
    <P className="flex-1 text-[14px]" style={{ color: "#c7c7cc" }}>
      Picked for your goal. Swap any of them, it&apos;s your workout.
    </P>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close this note"
      hitSlop={10}
      onPress={onClose}
      className="active:opacity-60"
    >
      <Icon name="close" size={16} color="#8e8e93" />
    </Pressable>
  </View>
);
