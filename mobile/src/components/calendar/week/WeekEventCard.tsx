import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { SelectEvent } from "../../../db/types";
import { useEvent } from "../../../hooks/EventContext";
import { isRestPreset } from "../../../utils/presets";
import { eventSubline } from "../../../utils/week";
import { isMissed } from "../../../workout/eventOutcome";
import { resolveEventPreset } from "../../../workout/planWorkout";
import { P } from "../../P";
import { HeroBackdrop } from "../../presets/PresetHero";
import { Lip } from "../../ui/Lip";
import { cardLift } from "../../ui/RealButton";
import { StartEventWorkoutButton } from "./StartEventWorkoutButton";

const LIP = 4;
const SINK = 2;
// The 5 largest bubbles; they only drift on the week on screen (see `active`)
const CARD_BUBBLES = 5;

interface Props {
  event: SelectEvent;
  isToday: boolean;
  /** On the week on screen: only then do the bubbles drift */
  active: boolean;
  templateCounts: Map<number, number>;
  durations: Map<number, number>;
  /** eventId → metres of a finished session's runs and rides */
  distances: Map<number, number>;
  /** eventId → outcome note, e.g. why you didn't train */
  notes: Map<number, string>;
  onPress: () => void;
}

/** A raised event card for the week view: colour edge, title, status line, and Start on today. */
export const WeekEventCard = ({
  event,
  isToday,
  active,
  templateCounts,
  durations,
  distances,
  notes,
  onPress,
}: Props) => {
  const { presets, workoutStatus } = useEvent();
  const preset = resolveEventPreset(event, presets);
  const exerciseCount = preset ? (templateCounts.get(preset.id) ?? 0) : null;
  const status = workoutStatus.get(event.id);
  const subline = eventSubline({
    status,
    minutes: durations.get(event.id) ?? null,
    distanceM: distances.get(event.id) ?? null,
    exerciseCount,
    note: notes.get(event.id),
  });
  const missed = isMissed(status, isRestPreset(preset ?? event));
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
      // A plan that didn't happen fades and is struck through, as on the month view
      style={missed ? { opacity: 0.5 } : undefined}
    >
      {/* The event's colour with the preset page's shading and drifting bubbles, clipped to the face */}
      <Lip
        pressed={pressed}
        lip={LIP}
        sink={SINK}
        color={event.color}
        lipColor="rgba(0,0,0,0.35)"
        radius={16}
        style={cardLift}
        faceClassName="overflow-hidden"
      >
        <HeroBackdrop seed={event.id} bubbles={CARD_BUBBLES} still={!active} />
        <View className="flex-row items-center gap-3 px-4 py-3">
          <View className="flex-1">
            <P
              className="text-[17px]"
              fontFamily="Rubik-SemiBold"
              numberOfLines={1}
              style={{ color: onColor, textDecorationLine: missed ? "line-through" : "none" }}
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
      </Lip>
    </Pressable>
  );
};
