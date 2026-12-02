import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { SelectEvent } from "../../../db/types";
import { useEvent } from "../../../hooks/EventContext";
import { eventSubline } from "../../../utils/week";
import { resolveEventPreset } from "../../../workout/planWorkout";
import { P } from "../../P";
import { HeroBackdrop } from "../../presets/PresetHero";
import { cardLift } from "../../ui/RealButton";
import { StartEventWorkoutButton } from "./StartEventWorkoutButton";

const LIP = 4;
const SINK = 2;
// A card is ~60px tall: 8 bands shade it as smoothly as the hero's 24, with a third of the views.
// A week mounts up to 3 pages of cards, so this is most of what a week change has to build.
const CARD_BANDS = 8;
// The 5 largest bubbles; they only drift on the week on screen (see `active`)
const CARD_BUBBLES = 5;

interface Props {
  event: SelectEvent;
  isToday: boolean;
  /** On the week on screen: only then do the bubbles drift */
  active: boolean;
  templateCounts: Map<number, number>;
  durations: Map<number, number>;
  onPress: () => void;
}

/** A raised event card for the week view: colour edge, title, status line, and Start on today. */
export const WeekEventCard = ({
  event,
  isToday,
  active,
  templateCounts,
  durations,
  onPress,
}: Props) => {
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

  // Yellow is too light for white text, as on the calendar pill
  const onColor = event.color === "#eab308" ? "#121212" : "#FFFFFF";

  return (
    // Static styles on a solid card (as TemplateItemCard does): a pressed-state style function
    // rendered without background on Android. Today is marked by the blue weekday only.
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subline ? `${event.title}, ${subline}` : event.title}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      className="rounded-[16px]"
      style={{
        backgroundColor: event.color,
        borderBottomWidth: pressed ? LIP - SINK : LIP,
        borderBottomColor: "rgba(0,0,0,0.35)",
        transform: [{ translateY: pressed ? SINK : 0 }],
        ...cardLift,
      }}
    >
      {/* The event's colour with the preset page's shading and drifting bubbles, clipped to the card */}
      <View className="overflow-hidden rounded-[16px]">
        <HeroBackdrop seed={event.id} bands={CARD_BANDS} bubbles={CARD_BUBBLES} still={!active} />
        <View className="flex-row items-center gap-3 px-4 py-3">
          <View className="flex-1">
            <P
              className="text-[17px]"
              fontFamily="Rubik-SemiBold"
              numberOfLines={1}
              style={{ color: onColor }}
            >
              {event.title}
            </P>
            {subline && (
              <P
                className="text-sm mt-0.5"
                fontFamily="Rubik-Medium"
                style={{ color: onColor, opacity: 0.8 }}
                numberOfLines={1}
              >
                {subline}
              </P>
            )}
          </View>
          {showStart && <StartEventWorkoutButton event={event} preset={preset} />}
        </View>
      </View>
    </Pressable>
  );
};
