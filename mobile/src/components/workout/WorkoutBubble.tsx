import { router, usePathname } from "expo-router";
import { Storage } from "expo-sqlite/kv-store";
import React, { useEffect, useMemo, useState } from "react";
import { AppState, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SelectWorkout } from "../../db/types";
import { getActiveWorkout, loadSession } from "../../db/workoutSession";
import { useEvent } from "../../hooks/EventContext";
import {
  BUBBLE_KEY,
  BubbleBounds,
  BubbleSide,
  bubblePoint,
  parseBubble,
  snapBubble,
} from "../../workout/bubblePosition";
import { lighten } from "../../utils/color";
import { formatClock } from "../../workout/formatClock";
import { isPaused } from "../../workout/pause";
import { workoutProgress } from "../../workout/sessionFlow";
import { isUnfinished } from "../../workout/unfinished";
import { useRestTimer } from "../../workout/useRestTimer";
import { P } from "../P";
import { GlowRing } from "./GlowRing";
import { pausedForText, usePausedFor, useWorkoutClock } from "./WorkoutHero";

// Roomy enough that the four rest lines inside keep clear of the ring
const SIZE = 100;
const STROKE = 4;
// A lifted grey rather than black, so the bubble stands off the app's black background
const CENTER = "#2c2c2b";
const REST_GREEN = "#30D158";
const STALE_GREY = "#636366";
const BADGE = 20;
const MARGIN = 12;

const savePosition = (side: BubbleSide, y: number) => {
  try {
    Storage.setItemSync(BUBBLE_KEY, JSON.stringify({ side, y }));
  } catch {
    // Only a convenience: the bubble falls back to its default spot
  }
};

/** The small "!" on a bubble whose workout has run for six hours. */
const StaleBadge = () => (
  <View
    pointerEvents="none"
    style={{
      position: "absolute",
      top: -2,
      right: -2,
      width: BADGE,
      height: BADGE,
      borderRadius: BADGE / 2,
      backgroundColor: "#FF9F0A",
      borderWidth: 2,
      borderColor: "#1a1a19",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <P className="text-[12px] leading-[14px] text-[#1a1a19]" fontFamily="Rubik-Bold">
      !
    </P>
  </View>
);

/** Slowly breathes the glow in and out; holds it steady with Reduce Motion on. */
const useGlow = () => {
  const reduceMotion = useReducedMotion();
  const glow = useSharedValue(0.75);
  useEffect(() => {
    if (reduceMotion) return;
    glow.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, [reduceMotion, glow]);
  return glow;
};

const Bubble = ({
  workout,
  color,
  title,
}: {
  workout: SelectWorkout;
  color: string;
  title: string;
}) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const clock = useWorkoutClock(workout);
  const { timer, secondsLeft } = useRestTimer();
  const glow = useGlow();

  // Sets done over planned, for the ring while training. The bubble only shows off the workout
  // screen, so the numbers can't change while it's up; loading once per mount is enough.
  const [setsRatio, setSetsRatio] = useState(0);
  useEffect(() => {
    loadSession(workout.id).then(detail => {
      if (detail) setSetsRatio(workoutProgress(detail.exercises).ratio);
    });
  }, [workout.id]);

  const bounds: BubbleBounds = useMemo(
    () => ({ width, height, size: SIZE, margin: MARGIN, top: insets.top, bottom: insets.bottom }),
    [width, height, insets.top, insets.bottom]
  );
  const start = useMemo(() => {
    let raw: string | null = null;
    try {
      raw = Storage.getItemSync(BUBBLE_KEY);
    } catch {
      raw = null;
    }
    return bubblePoint(parseBubble(raw, bounds), bounds);
  }, [bounds]);

  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);
  useEffect(() => {
    x.value = start.x;
    y.value = start.y;
  }, [start, x, y]);

  const settle = reduceMotion ? 0 : 220;
  const open = () => router.push(`/workout/${workout.id}`);
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(6)
      .onStart(() => {
        fromX.value = x.value;
        fromY.value = y.value;
      })
      .onUpdate(e => {
        x.value = fromX.value + e.translationX;
        y.value = fromY.value + e.translationY;
      })
      .onEnd(() => {
        const snapped = snapBubble(x.value, y.value, bounds);
        const point = bubblePoint(snapped, bounds);
        x.value = withTiming(point.x, { duration: settle });
        y.value = withTiming(point.y, { duration: settle });
        runOnJS(savePosition)(snapped.side, snapped.y);
      });
    const tap = Gesture.Tap().onEnd((_e, success) => {
      if (success) runOnJS(open)();
    });
    return Gesture.Exclusive(pan, tap);
    // `open` only depends on the workout id
  }, [bounds, settle, workout.id, x, y, fromX, fromY]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
    shadowOpacity: glow.value,
  }));

  // Pausing clears the rest timer, so a paused bubble never shows a rest
  const paused = isPaused(workout);
  const pausedLabel = pausedForText(usePausedFor(paused ? workout.pausedAt : null));
  const resting = !!timer && !paused;
  // Re-checked on every clock tick; past six hours the workout is probably forgotten
  const stale = isUnfinished(workout.startedAt, new Date());
  const restFraction = timer?.totalSec ? Math.min(1, secondsLeft / timer.totalSec) : 1;
  const ringColor = stale || paused ? STALE_GREY : resting ? REST_GREEN : color;
  // "Next: Chin-up · set 3" → "next Chin-up" over "set 3", each on its own line under the clock
  const [restNext, restSet] = (timer?.body ?? "").replace(/^Next:\s*/, "next ").split(" · ");

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={
          resting
            ? `Rest ${formatClock(secondsLeft * 1000)} left, open workout`
            : paused
              ? `Workout ${pausedLabel?.toLowerCase() ?? `paused at ${clock}`}, open to resume`
              : `Workout ${clock}${stale ? ", still running after 6 hours" : ""}, open`
        }
        accessibilityActions={[{ name: "activate" }]}
        onAccessibilityAction={open}
        style={[
          {
            position: "absolute",
            left: 0,
            top: 0,
            width: SIZE,
            height: SIZE,
            borderRadius: SIZE / 2,
            // Android draws elevation only under a view with a background
            backgroundColor: CENTER,
            // The glow: a soft shadow in the ring's colour, breathing via shadowOpacity
            shadowColor: ringColor,
            shadowRadius: 22,
            shadowOffset: { width: 0, height: 0 },
            elevation: 10,
          },
          style,
        ]}
      >
        <GlowRing
          size={SIZE}
          stroke={STROKE}
          fraction={resting ? restFraction : setsRatio}
          color={ringColor}
          inner={CENTER}
          linear={resting}
        >
          <P
            className="text-[10px] leading-[12px] uppercase tracking-wider"
            fontFamily="Rubik-Bold"
            numberOfLines={1}
            // Lighter than the ring and a little apart from the clock below
            style={{ color: lighten(ringColor), maxWidth: SIZE - 30, marginBottom: 3 }}
          >
            {resting ? "Rest" : paused ? "Paused" : title}
          </P>
          <P
            className="text-[15px] leading-[18px] text-white"
            fontFamily="Rubik-Bold"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {resting ? formatClock(secondsLeft * 1000) : clock}
          </P>
          <P
            className="text-[10px] leading-[12px] text-[#8e8e93]"
            numberOfLines={1}
            style={{ maxWidth: SIZE - 28 }}
          >
            {resting
              ? restNext
              : paused
                ? // "for 1 h 20 min" fits where "Paused 1 h 20 min" up top didn't
                  (pausedLabel?.replace("Paused", "for") ?? "tap to resume")
                : "still going"}
          </P>
          {resting && restSet ? (
            <P className="text-[10px] leading-[12px] text-white" fontFamily="Rubik-SemiBold">
              {restSet}
            </P>
          ) : null}
        </GlowRing>
        {stale && <StaleBadge />}
      </Animated.View>
    </GestureDetector>
  );
};

/**
 * The running workout as a floating bubble over every screen except the workout itself.
 * Tap to go back; drag to move, it snaps to the nearest side edge and remembers where.
 */
export const WorkoutBubble = () => {
  const pathname = usePathname();
  const { presets, workoutStatus } = useEvent();
  const [active, setActive] = useState<SelectWorkout | null>(null);

  useEffect(() => {
    getActiveWorkout().then(setActive);
  }, [pathname, workoutStatus]);
  useEffect(() => {
    const sub = AppState.addEventListener(
      "change",
      s => s === "active" && getActiveWorkout().then(setActive)
    );
    return () => sub.remove();
  }, []);

  if (!active || pathname.startsWith("/workout/")) return null;
  const preset = presets.find(p => p.id === active.presetId);
  return (
    <Bubble
      workout={active}
      color={preset?.color ?? "#0A84FF"}
      title={preset?.title ?? "Workout"}
    />
  );
};
