import { router, usePathname } from "expo-router";
import { Storage } from "expo-sqlite/kv-store";
import React, { useEffect, useMemo, useState } from "react";
import { AppState, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SelectWorkout } from "../../db/types";
import { getActiveWorkout } from "../../db/workoutSession";
import { useEvent } from "../../hooks/EventContext";
import {
  BUBBLE_KEY,
  BubbleBounds,
  BubbleSide,
  bubblePoint,
  parseBubble,
  snapBubble,
} from "../../workout/bubblePosition";
import { formatClock } from "../../workout/formatClock";
import { useRestTimer } from "../../workout/useRestTimer";
import { P } from "../P";
import { useWorkoutClock } from "./WorkoutHero";

const SIZE = 64;
const MARGIN = 12;
const TICKS = 36;
const TICK = 4;

const savePosition = (side: BubbleSide, y: number) => {
  try {
    Storage.setItemSync(BUBBLE_KEY, JSON.stringify({ side, y }));
  } catch {
    // Only a convenience: the bubble falls back to its default spot
  }
};

/** A ring of dots around the bubble; the lit ones are the rest still left. */
const RestRing = ({ fraction }: { fraction: number }) => {
  const lit = Math.ceil(fraction * TICKS);
  const r = SIZE / 2 - TICK;
  return (
    <View pointerEvents="none" style={{ position: "absolute", width: SIZE, height: SIZE }}>
      {Array.from({ length: TICKS }, (_, i) => {
        // Clockwise from 12 o'clock; the ring empties from the start
        const a = (i / TICKS) * Math.PI * 2 - Math.PI / 2;
        return (
          <View
            key={i}
            style={{
              position: "absolute",
              width: TICK,
              height: TICK,
              borderRadius: TICK / 2,
              left: SIZE / 2 + Math.cos(a) * r - TICK / 2,
              top: SIZE / 2 + Math.sin(a) * r - TICK / 2,
              backgroundColor: i >= TICKS - lit ? "#FFFFFF" : "rgba(255,255,255,0.25)",
            }}
          />
        );
      })}
    </View>
  );
};

const Bubble = ({ workout, color }: { workout: SelectWorkout; color: string }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const clock = useWorkoutClock(workout.startedAt, null);
  const { timer, secondsLeft } = useRestTimer();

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
  }));

  const resting = !!timer;
  const fraction = timer?.totalSec ? Math.min(1, secondsLeft / timer.totalSec) : 1;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={
          resting
            ? `Rest ${formatClock(secondsLeft * 1000)} left, open workout`
            : `Workout ${clock}, open`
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
            backgroundColor: color,
            alignItems: "center",
            justifyContent: "center",
            borderBottomWidth: 4,
            borderBottomColor: "rgba(0,0,0,0.3)",
            shadowColor: "#000",
            shadowOpacity: 0.4,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 4 },
            elevation: 8,
          },
          style,
        ]}
      >
        {resting && <RestRing fraction={fraction} />}
        <P
          className="text-[13px] text-white"
          fontFamily="Rubik-SemiBold"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {resting ? formatClock(secondsLeft * 1000) : clock}
        </P>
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
  const color = presets.find(p => p.id === active.presetId)?.color ?? "#0A84FF";
  return <Bubble workout={active} color={color} />;
};
