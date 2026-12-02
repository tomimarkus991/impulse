import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { SelectEvent } from "../../../db/types";
import { useEvent } from "../../../hooks/EventContext";
import { eventSubline } from "../../../utils/week";
import { resolveEventPreset } from "../../../workout/planWorkout";
import { P } from "../../P";
import { cardLift } from "../../ui/RealButton";
import { StartEventWorkoutButton } from "./StartEventWorkoutButton";

const PRIMARY = "#0A84FF";
const LIP = 4;
const SINK = 2;

interface Props {
  event: SelectEvent;
  isToday: boolean;
  templateCounts: Map<number, number>;
  durations: Map<number, number>;
  onPress: () => void;
}

/** A raised event card for the week view: colour edge, title, status line, and Start on today. */
export const WeekEventCard = ({ event, isToday, templateCounts, durations, onPress }: Props) => {
  const { presets, workoutStatus } = useEvent();
  const preset = resolveEventPreset(event, presets);
  const exerciseCount = preset ? (templateCounts.get(preset.id) ?? 0) : null;
  const status = workoutStatus.get(event.id);
  const subline = eventSubline({
    status,
    minutes: durations.get(event.id) ?? null,
    exerciseCount,
  });
  // Start needs a template to copy; Resume only needs the running session
  const showStart = isToday && preset != null && (status === "active" || !!exerciseCount);

  const [pressed, setPressed] = useState(false);

  return (
    // Static styles on a solid card (as TemplateItemCard does): a pressed-state style function
    // and a glow on a transparent wrapper both rendered wrong on Android
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subline ? `${event.title}, ${subline}` : event.title}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      className="flex-row rounded-[16px]"
      style={{
        backgroundColor: "#262625",
        borderBottomWidth: pressed ? LIP - SINK : LIP,
        borderBottomColor: "#121212",
        transform: [{ translateY: pressed ? SINK : 0 }],
        ...(isToday
          ? {
              borderWidth: 2,
              borderColor: PRIMARY,
              shadowColor: PRIMARY,
              shadowOpacity: 0.45,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 0 },
              elevation: 6,
            }
          : cardLift),
      }}
    >
      {/* Colour edge with its own left corners, so the card needs no overflow clipping */}
      <View
        className="w-1.5"
        style={{
          backgroundColor: event.color,
          borderTopLeftRadius: 14,
          borderBottomLeftRadius: 14,
        }}
      />
      <View className="flex-row items-center flex-1 gap-3 py-3 pl-3.5 pr-3">
        <View className="flex-1">
          <P className="text-base" fontFamily="Rubik-SemiBold" numberOfLines={1}>
            {event.title}
          </P>
          {subline && (
            <P className="text-sm mt-0.5" style={{ color: "#8e8e93" }} numberOfLines={1}>
              {subline}
            </P>
          )}
        </View>
        {showStart && <StartEventWorkoutButton event={event} preset={preset} />}
      </View>
    </Pressable>
  );
};
