import * as Linking from "expo-linking";
import { usePathname } from "expo-router";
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
  getOverlaySnooze,
  setOverlayPref,
  snoozeOverlayAsk,
  useOverlayAllowed,
  useOverlayPref,
} from "../../settings/overlayBubblePref";
import { overlayBubbleFor, shouldAskOverlay } from "../../workout/overlayBubble";
import { workoutProgress } from "../../workout/sessionFlow";
import { useRestTimer } from "../../workout/useRestTimer";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

/**
 * Asked during a workout while Android hasn't allowed the bubble. Allow opens Android's page;
 * Not now puts the question off for 3, 5, 7, 10, then 14 days. Closing it any other way (back,
 * a tap outside) isn't an answer, so the next workout asks again.
 */
const AskSheet = ({ onDone }: { onDone: () => void }) => {
  const [snoozedDays, setSnoozedDays] = useState<number | null>(null);

  if (snoozedDays != null) {
    return (
      <Sheet visible onClose={onDone}>
        <P className="text-[17px]">
          You'll be asked again in {snoozedDays} days. You can turn it on any time in Settings,
          under “Workout bubble over other apps”.
        </P>
        <RealButton title="OK" onPress={onDone} />
      </Sheet>
    );
  }

  return (
    <Sheet visible onClose={onDone}>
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
          // If you come back without allowing it, the next ask waits like a Not now
          snoozeOverlayAsk();
          openOverlaySettings();
          onDone();
        }}
      />
      <RealButton
        title="Not now"
        variant="neutral"
        onPress={() => setSnoozedDays(snoozeOverlayAsk())}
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

  // Only on the workout screen, once it has settled: a sheet opened while the event sheet is
  // still closing can be lost. Once per workout, so backing out of it doesn't ask again
  const pathname = usePathname();
  const askedFor = useRef<string | null>(null);
  const shouldAsk =
    !!active &&
    askedFor.current !== active.id &&
    pathname.startsWith("/workout/") &&
    shouldAskOverlay({
      available: hasOverlayBubble,
      hasActive: true,
      allowed,
      snooze: getOverlaySnooze(),
      now: new Date(),
    });
  useEffect(() => {
    if (!shouldAsk || !active) return;
    const id = active.id;
    const t = setTimeout(() => {
      askedFor.current = id;
      setAsking(true);
    }, 800);
    return () => clearTimeout(t);
  }, [shouldAsk]);

  return asking ? <AskSheet onDone={() => setAsking(false)} /> : null;
};
