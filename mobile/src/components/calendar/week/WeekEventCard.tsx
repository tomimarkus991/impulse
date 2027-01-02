import type { SessionTime } from "../../../db/workouts";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { SelectEvent } from "../../../db/types";
import { useEvent } from "../../../hooks/EventContext";
import { withEmoji } from "../../../utils/presetEmoji";
import { isRestPreset } from "../../../utils/presets";
import { eventSubline } from "../../../utils/week";
import { endedBeforeToday, isMissed, outcomeIcon } from "../../../workout/eventOutcome";
import type { GoalPill } from "../../../workout/goalProgress";
import { resolveEventPreset } from "../../../workout/planWorkout";
import { readinessLevel, withReadinessLabel } from "../../../workout/readiness";
import { rpeInfo, withRpeLabel } from "../../../workout/rpe";
import { P } from "../../P";
import { Icon } from "../../ui/Icon";
import { HeroBackdrop } from "../../presets/PresetHero";
import { Lip } from "../../ui/Lip";
import { Battery } from "../../workout/Battery";
import { cardLift } from "../../ui/RealButton";
import { StartEventWorkoutButton } from "./StartEventWorkoutButton";

const LIP = 4;
const SINK = 2;
// The 5 largest bubbles
const CARD_BUBBLES = 5;

interface Props {
  event: SelectEvent;
  isToday: boolean;
  templateCounts: Map<number, number>;
  durations: Map<number, SessionTime>;
  /** eventId → metres of a finished session's runs and rides */
  distances: Map<number, number>;
  /** eventId → outcome note, e.g. why you didn't train */
  notes: Map<number, string>;
  /** Goal pills: coming sessions by routine id, done ones by event id */
  goalPills?: { coming: Map<number, GoalPill>; done: Map<number, GoalPill> };
  /** "Day 2 of 3" on each day of a multi-day event */
  spanLabel?: string | null;
  onPress: () => void;
}

/** A raised event card for the week view: colour edge, title, status line, and Start on today. */
export const WeekEventCard = ({
  event,
  isToday,
  templateCounts,
  durations,
  distances,
  notes,
  goalPills,
  spanLabel,
  onPress,
}: Props) => {
  const { presets, workoutStatus, workoutReadiness, workoutRpe, workoutSplit } = useEvent();
  const preset = resolveEventPreset(event, presets);
  const exerciseCount = preset ? (templateCounts.get(preset.id) ?? 0) : null;
  const status = workoutStatus.get(event.id);
  const icon = outcomeIcon(status);
  const subline =
    [
      spanLabel,
      eventSubline({
        status,
        minutes: durations.get(event.id)?.minutes ?? null,
        startedAt: durations.get(event.id)?.startedAt ?? null,
        distanceM: distances.get(event.id) ?? null,
        exerciseCount,
        note: notes.get(event.id),
      }),
    ]
      .filter(Boolean)
      .join(" · ") || null;
  const missed = isMissed(
    status,
    isRestPreset(preset ?? event),
    endedBeforeToday(event, preset != null, new Date())
  );
  const rest = isRestPreset(preset ?? event);
  const goalPill =
    status === "finished"
      ? goalPills?.done.get(event.id)
      : status === undefined && !missed && !rest && !event.trip && preset
        ? goalPills?.coming.get(preset.id)
        : undefined;
  const readinessValue = workoutReadiness.get(event.id);
  const readiness = readinessLevel(readinessValue ?? null);
  const rpe = workoutRpe.get(event.id);
  const split = workoutSplit.has(event.id);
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
      accessibilityLabel={
        withRpeLabel(
          withReadinessLabel(subline ? `${event.title}, ${subline}` : event.title, readinessValue),
          rpe
        ) + (split ? ", split session" : "")
      }
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      // A plan that didn't happen fades and is struck through, as on the month view
      style={missed ? { opacity: 0.5 } : undefined}
      // Android kept the old look when a plan went from logged back to missed (a deleted workout):
      // a new view for each state draws it fresh
      key={missed ? "missed" : "plan"}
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
        <HeroBackdrop seed={event.id} bubbles={CARD_BUBBLES} />
        <View className="flex-row items-center gap-3 px-4 py-3">
          <View className="flex-1">
            <P
              className="text-[17px]"
              fontFamily="Rubik-SemiBold"
              numberOfLines={1}
              style={{ color: onColor, textDecorationLine: missed ? "line-through" : "none" }}
            >
              {event.trip ? `✈ ${event.title}` : withEmoji(event.title, preset?.emoji)}
            </P>
            {subline && (
              <View className="flex-row items-center gap-1 mt-0.5">
                {icon && <Icon name={icon} size={18} />}
                <P
                  className="flex-shrink text-sm"
                  fontFamily="Rubik-Medium"
                  style={{ color: onColor, opacity: 0.8 }}
                  numberOfLines={1}
                >
                  {subline}
                </P>
              </View>
            )}
            {goalPill && (
              <View
                className="flex-row items-center gap-1 mt-1.5"
                accessibilityLabel={`Goal: ${goalPill.name} ${goalPill.value}`}
              >
                <View
                  className="flex-row items-center"
                  style={{
                    backgroundColor:
                      goalPill.kind === "gain" ? "rgba(48,209,88,0.22)" : "rgba(255,214,10,0.2)",
                    borderRadius: 6,
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                    flexShrink: 1,
                    gap: 4,
                  }}
                >
                  {/* The name shrinks; the numbers always show */}
                  <P
                    className="text-[12px] flex-shrink"
                    fontFamily="Rubik-SemiBold"
                    numberOfLines={1}
                    style={{ color: goalPill.kind === "gain" ? "#30D158" : "#FFD60A" }}
                  >
                    {goalPill.kind === "gain" ? "▲ " : "🎯 "}
                    {goalPill.name}
                  </P>
                  <P
                    className="text-[12px]"
                    fontFamily="Rubik-SemiBold"
                    style={{ color: goalPill.kind === "gain" ? "#30D158" : "#FFD60A" }}
                  >
                    {goalPill.value}
                  </P>
                </View>
                {goalPill.more > 0 && (
                  <View
                    style={{
                      backgroundColor: "rgba(0,0,0,0.35)",
                      borderRadius: 6,
                      paddingHorizontal: 5,
                      paddingVertical: 2,
                    }}
                  >
                    <P className="text-[12px] text-white" fontFamily="Rubik-SemiBold">
                      +{goalPill.more}
                    </P>
                  </View>
                )}
              </View>
            )}
          </View>
          {(readiness || rpe != null || split) && (
            // Stacked, so the Split chip takes no width from the subline
            <View className="items-end" style={{ gap: 4 }}>
              {/* One chip holds both: how ready you were, then how hard it was */}
              {(readiness || rpe != null) && (
                <View
                  className="flex-row items-center"
                  style={{
                    backgroundColor: "rgba(0,0,0,0.35)",
                    borderRadius: 8,
                    paddingHorizontal: 6,
                    paddingVertical: 4,
                    gap: 4,
                  }}
                  accessible={false}
                >
                  {readiness && (
                    <>
                      <Battery level={readiness} width={20} />
                      <P className="text-[11px] text-white" fontFamily="Rubik-SemiBold">
                        {readiness.label}
                      </P>
                    </>
                  )}
                  {readiness && rpe != null && (
                    <View
                      style={{
                        width: 1,
                        height: 12,
                        marginHorizontal: 3,
                        backgroundColor: "rgba(255,255,255,0.35)",
                      }}
                    />
                  )}
                  {rpe != null && (
                    <>
                      <P
                        className="text-[11px]"
                        fontFamily="Rubik-Bold"
                        style={{ color: rpeInfo(rpe).color }}
                      >
                        {rpe}
                      </P>
                      <P className="text-[11px] text-white" fontFamily="Rubik-SemiBold">
                        {rpeInfo(rpe).word}
                      </P>
                    </>
                  )}
                </View>
              )}
              {split && (
                // Paused an hour or more: started in the morning, finished later
                <View
                  style={{
                    backgroundColor: "rgba(0,0,0,0.35)",
                    borderRadius: 8,
                    paddingHorizontal: 6,
                    paddingVertical: 4,
                  }}
                  accessible={false}
                >
                  <P className="text-[11px] text-[#c7c7cc]" fontFamily="Rubik-SemiBold">
                    Split
                  </P>
                </View>
              )}
            </View>
          )}
          {showStart && <StartEventWorkoutButton event={event} onStart={onPress} />}
        </View>
      </Lip>
    </Pressable>
  );
};
