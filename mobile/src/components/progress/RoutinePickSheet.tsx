import React from "react";
import { Pressable, View } from "react-native";
import type { SuggestionRoutine } from "../../workout/progress/weekSuggestions";
import { P } from "../P";
import { Sheet } from "../ui/Sheet";

/** The routines a week suggestion can add to, for its "change" link: a colour dot and a title. */
export const RoutinePickSheet = ({
  visible,
  routines,
  onPick,
  onClose,
  title = "Add to which routine?",
}: {
  visible: boolean;
  title?: string;
  routines: SuggestionRoutine[];
  onPick: (routineId: number) => void;
  onClose: () => void;
}) => (
  <Sheet visible={visible} onClose={onClose}>
    <P className="text-xl" fontFamily="Rubik-SemiBold">
      {title}
    </P>
    <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
      {routines.map((r, i) => (
        <Pressable
          key={r.id}
          accessibilityRole="button"
          accessibilityLabel={r.title}
          onPress={() => onPick(r.id)}
          className="flex-row items-center gap-3 px-4 min-h-[52px] active:opacity-70"
          style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
        >
          <View className="rounded-full size-2.5" style={{ backgroundColor: r.color }} />
          <P className="flex-1 text-[16px]" numberOfLines={1}>
            {r.title}
          </P>
        </Pressable>
      ))}
    </View>
  </Sheet>
);
