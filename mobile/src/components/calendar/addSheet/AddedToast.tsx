import { Icon } from "../../ui/Icon";
import { format } from "date-fns";
import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeInDown, FadeInUp, FadeOutDown, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SelectEvent } from "../../../db/types";
import { P } from "../../P";
import { toastAtTop } from "../calendarScroll";
import { textColorOn } from "./PresetTile";

const VISIBLE_MS = 4000;

interface Props {
  event: SelectEvent;
  /** "Push added" when planned, "Push logged" when a past day's workout was logged */
  verb?: "added" | "logged";
  onUndo: () => void;
  onDismiss: () => void;
}

export const AddedToast = ({ event, verb = "added", onUndo, onDismiss }: Props) => {
  const insets = useSafeAreaInsets();
  // Scrolled to the bottom, or added to the month's last row, the new event sits where the toast
  // would: show it at the top instead. Read once, so the toast doesn't jump while it's up
  const [top] = useState(() => toastAtTop(new Date(event.start)));

  useEffect(() => {
    const timeout = setTimeout(onDismiss, VISIBLE_MS);

    return () => clearTimeout(timeout);
  }, [event.id]);

  return (
    <Animated.View
      entering={(top ? FadeInUp : FadeInDown).duration(200)}
      exiting={(top ? FadeOutUp : FadeOutDown).duration(200)}
      accessibilityLiveRegion="polite"
      className="absolute flex-row items-center gap-3 py-2.5 pl-4 pr-2.5 left-4 right-4 rounded-[18px] bg-[#2c2c2b]"
      style={[top ? { top: insets.top + 8 } : { bottom: insets.bottom + 24 }, { elevation: 8 }]}
    >
      <View
        className="items-center justify-center rounded-full size-8"
        style={{ backgroundColor: event.color }}
      >
        <Icon name="check" size={18} color={textColorOn(event.color)} />
      </View>
      <View className="flex-1">
        <P className="text-base" fontFamily="Rubik-Medium" numberOfLines={1}>
          {event.title} {verb}
        </P>
        <P className="text-[13px] text-[#a1a1a6]">{format(event.start, "EEE d MMM")}</P>
      </View>
      <Pressable onPress={onUndo} className="justify-center h-11 px-3.5">
        <P className="text-base text-primary" fontFamily="Rubik-SemiBold">
          Undo
        </P>
      </Pressable>
    </Animated.View>
  );
};
