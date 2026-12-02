import * as Linking from "expo-linking";
import React, { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import {
  hasOverlayBubble,
  openOverlaySettings,
  setOverlayBubble,
  stopOverlayBubble,
} from "../../../modules/workout-notification";
import type { SelectWorkout } from "../../db/types";
import { getActiveWorkout, loadSession } from "../../db/workoutSession";
import { useEvent } from "../../hooks/EventContext";
import {
  setOverlayPref,
  useOverlayAllowed,
  useOverlayPref,
} from "../../settings/overlayBubblePref";
import { overlayBubbleFor, shouldAskOverlay } from "../../workout/overlayBubble";
import { workoutProgress } from "../../workout/sessionFlow";
import { useRestTimer } from "../../workout/useRestTimer";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

/** Asked once, at the first workout: Allow opens Android's page, Not now points to Settings. */
const AskSheet = ({ onDone }: { onDone: () => void }) => {
  const [declined, setDeclined] = useState(false);

  if (declined) {
    return (
      <Sheet visible onClose={onDone}>
        <P className="text-[17px]">
          You can turn it on later in Settings, under “Workout bubble over other apps”.
        </P>
        <RealButton title="OK" onPress={onDone} />
      </Sheet>
    );
  }

  return (
    <Sheet
      visible
      onClose={() => {
        setOverlayPref("off");
        onDone();
      }}
    >
      <View className="gap-1">
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          See your rest timer over other apps
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          A small bubble with the workout clock and rest countdown floats over other apps while you
          train. Android asks you to allow it on the next screen.
        </P>
      </View>
      <RealButton
        title="Allow"
        onPress={() => {
          setOverlayPref("on");
          openOverlaySettings();
          onDone();
        }}
      />
      <RealButton
        title="Not now"
        variant="neutral"
        onPress={() => {
          setOverlayPref("off");
          setDeclined(true);
        }}
      />
    </Sheet>
  );
};

/**
 * Keeps the Android bubble over other apps in step with the active workout. The bubble itself is
 * native and only shows while the app is in the background; this sends it what to show.
 */
export const OverlayWorkoutBubble = () => {
  const { presets, workoutStatus } = useEvent();
  const [active, setActive] = useState<SelectWorkout | null>(null);
  const [setsRatio, setSetsRatio] = useState(0);
  const [asking, setAsking] = useState(false);
  const { timer } = useRestTimer();
  const pref = useOverlayPref();
  const allowed = useOverlayAllowed();

  useEffect(() => {
    getActiveWorkout().then(setActive);
  }, [workoutStatus]);

  // Sets done change while the app is open; reload on a rest (a set was just saved) and on leaving
  const activeId = active?.id;
  useEffect(() => {
    if (!hasOverlayBubble || !activeId) return;
    const load = () =>
      loadSession(activeId).then(detail => {
        if (detail) setSetsRatio(workoutProgress(detail.exercises).ratio);
      });
    load();
    const sub = AppState.addEventListener("change", s => s !== "active" && load());
    return () => sub.remove();
  }, [activeId, timer?.endsAt]);

  const preset = presets.find(p => p.id === active?.presetId);
  const bubble = overlayBubbleFor({
    active,
    enabled: hasOverlayBubble && pref === "on" && allowed,
    title: preset?.title ?? "Workout",
    color: preset?.color ?? "#0A84FF",
    setsRatio,
    timer,
    url: active ? Linking.createURL(`/workout/${active.id}`) : "",
  });
  const key = JSON.stringify(bubble);
  const latest = useRef(bubble);
  latest.current = bubble;

  useEffect(() => {
    if (bubble) setOverlayBubble(bubble);
    else stopOverlayBubble();
    // `key` is the whole state, so a re-render with the same state doesn't send it again
  }, [key]);

  useEffect(() => {
    // Android may have stopped the bubble meanwhile; opening the app starts it again
    const sub = AppState.addEventListener("change", s => {
      if (s === "active" && latest.current) setOverlayBubble(latest.current);
    });
    return () => sub.remove();
  }, []);

  const shouldAsk = shouldAskOverlay(pref, !!active, hasOverlayBubble);
  useEffect(() => {
    if (shouldAsk) setAsking(true);
  }, [shouldAsk]);

  return asking ? <AskSheet onDone={() => setAsking(false)} /> : null;
};
