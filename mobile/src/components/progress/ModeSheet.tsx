import React from "react";
import { Pressable, View } from "react-native";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../../workout/labels";
import type { Mode } from "../../workout/progress/patternModes";
import { weekRangeText } from "../../workout/progress/weeklyGuide";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";

const ROWS: { mode: Mode; label: string }[] = [
  { mode: "focus", label: "Focus on this" },
  { mode: "normal", label: "Normal" },
  { mode: "maintain", label: "Maintain only" },
];

/**
 * A suggestion card's ⋯: one pattern's mode, a shortcut to the goal sheet's switch. A sheet and
 * not a popover, because a popover is placed in window coordinates and lands wrong in the
 * scrolling card.
 */
export const ModeSheet = ({
  open,
  pattern,
  mode,
  onPick,
  onClose,
}: {
  open: boolean;
  /** Kept after closing, so the title doesn't blank out while the sheet slides away */
  pattern: Pattern | null;
  mode: Mode;
  onPick: (mode: Mode) => void;
  onClose: () => void;
}) => (
  <Sheet visible={open} onClose={onClose}>
    <P className="text-xl" fontFamily="Rubik-SemiBold">
      {pattern ? PATTERN_LABEL[pattern] : ""}
    </P>
    <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
      {ROWS.map((r, i) => (
        <Pressable
          key={r.mode}
          accessibilityRole="button"
          accessibilityLabel={r.label}
          accessibilityState={{ selected: r.mode === mode }}
          onPress={() => onPick(r.mode)}
          className="flex-row items-center gap-3 px-4 py-2 min-h-[52px] active:opacity-70"
          style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
        >
          <View className="flex-1">
            <P className="text-[16px]">{r.label}</P>
            {pattern && (
              <P className="text-[12px] text-[#8e8e93]">{weekRangeText(pattern, r.mode)}</P>
            )}
          </View>
          {r.mode === mode && <Icon name="check" size={18} color="#0A84FF" />}
        </Pressable>
      ))}
    </View>
  </Sheet>
);
