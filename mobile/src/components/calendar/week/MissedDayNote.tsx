import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../../P";

/**
 * Under the latest missed session of this week (workout/missedNote): leave it skipped. The card takes
 * the touch so a tap on it doesn't open the day row's "Add event".
 */
export const MissedDayNote = ({ title, onDismiss }: { title: string; onDismiss: () => void }) => (
  <View className="px-3 py-2.5 rounded-[14px] bg-[#2c2c2b]" onStartShouldSetResponder={() => true}>
    <View className="flex-row items-start gap-2">
      <P className="flex-1 text-[14px] text-[#E5E5E7]" fontFamily="Rubik-Medium" numberOfLines={2}>
        {`Missed ${title}? It's fine to leave it skipped`}
      </P>
      <Pressable accessibilityRole="button" accessibilityLabel="Hide note" hitSlop={12} onPress={onDismiss}>
        <P className="text-[14px] text-[#8e8e93]">✕</P>
      </Pressable>
    </View>
    <P className="mt-1 text-[13px] text-[#a1a1a6]">
      One missed session costs next to nothing: strength and muscle hold for about 3 weeks. Don't squeeze it into
      the rest of the week.
    </P>
  </View>
);
