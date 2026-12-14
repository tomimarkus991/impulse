import { differenceInCalendarDays } from "date-fns";
import React from "react";
import { View } from "react-native";
import Animated, { Easing, SlideInDown } from "react-native-reanimated";
import type { EndPick } from "../../hooks/EndPickContext";
import { spanCaption } from "../../utils/eventSpan";
import { fromYmd } from "../../workout/guardrails/history";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

/** Under the month while a period's last day is picked: how long it is now, and Done */
export const EndPickBar = ({ pick, onDone }: { pick: EndPick; onDone: () => void }) => {
  const start = fromYmd(pick.start);
  const days = differenceInCalendarDays(fromYmd(pick.end), start) + 1;
  return (
    <Animated.View
      entering={SlideInDown.duration(280).easing(Easing.out(Easing.cubic))}
      className="absolute left-0 right-0 bottom-0 flex-row items-center gap-3 px-5 pt-4 pb-5 rounded-t-[28px] bg-[#222221]"
    >
      <View className="flex-1">
        <P className="text-[17px]" fontFamily="Rubik-SemiBold">
          Tap the last day
        </P>
        <P className="text-[13px] text-[#a1a1a6]" accessibilityLiveRegion="polite">
          {spanCaption(start, days)}
        </P>
      </View>
      <RealButton title="Done" size="pill" onPress={onDone} />
    </Animated.View>
  );
};
