import { useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { loadTemplateCounts } from "../../../db/templates";
import { SelectEvent } from "../../../db/types";
import {
  loadFinishedDistances,
  loadSessionTimes,
  type SessionTime,
  loadOutcomeNotes,
} from "../../../db/workouts";
import { useEvent } from "../../../hooks/EventContext";
import { loadGoalPills } from "../../../hooks/useGoalProgress";
import type { GoalPill } from "../../../workout/goalProgress";
import { PagerHandle, slideTo } from "../slideTo";
import { WeekPage } from "./WeekPage";

interface Props {
  anchorWeek: Date;
  weekIndex: number;
  setWeekIndex: (index: number) => void;
  setSelectedEvent: (event: SelectEvent) => void;
  /** Lets the header arrows step a week */
  controlRef?: React.Ref<WeekPagerHandle>;
}

export type WeekPagerHandle = PagerHandle;

// Same swipe feel as MonthPager
const SWIPE_DISTANCE_RATIO = 0.25;
const SWIPE_VELOCITY = 500;

const Page = ({
  pageIndex,
  offset,
  width,
  children,
}: {
  pageIndex: number;
  offset: SharedValue<number>;
  width: number;
  children: React.ReactNode;
}) => {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: pageIndex * width + offset.value }],
  }));

  return (
    <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width }, style]}>
      {children}
    </Animated.View>
  );
};

/** Horizontal week pager, built like MonthPager: the previous and next weeks stay mounted. */
export const WeekPager = ({
  anchorWeek,
  weekIndex,
  setWeekIndex,
  setSelectedEvent,
  controlRef,
}: Props) => {
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const { workoutStatus, dataVersion } = useEvent();
  const index = useSharedValue(weekIndex);
  const offset = useSharedValue(-weekIndex * width);
  const [templateCounts, setTemplateCounts] = useState<Map<number, number>>(new Map());
  const [durations, setDurations] = useState<Map<number, SessionTime>>(new Map());
  const [distances, setDistances] = useState<Map<number, number>>(new Map());
  const [notes, setNotes] = useState<Map<number, string>>(new Map());
  const [goalPills, setGoalPills] = useState<{
    coming: Map<number, GoalPill>;
    done: Map<number, GoalPill>;
  }>({ coming: new Map(), done: new Map() });

  // Templates are edited on other screens, so refresh on focus as well as when sessions change
  useFocusEffect(
    useCallback(() => {
      loadTemplateCounts().then(setTemplateCounts);
      loadSessionTimes().then(setDurations);
      loadFinishedDistances().then(setDistances);
      loadOutcomeNotes().then(setNotes);
      loadGoalPills(new Date())
        .then(setGoalPills)
        .catch(e => console.warn("Failed to load goal pills", e));
    }, [workoutStatus, dataVersion])
  );

  // Keep the track aligned when the screen width changes (rotation)
  useEffect(() => {
    index.value = weekIndex;
    offset.value = -weekIndex * width;
  }, [width]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-15, 15])
        .failOffsetY([-15, 15])
        .onUpdate(e => {
          offset.value = -index.value * width + e.translationX;
        })
        .onEnd(e => {
          const goNext =
            e.translationX < -width * SWIPE_DISTANCE_RATIO || e.velocityX < -SWIPE_VELOCITY;
          const goPrev =
            e.translationX > width * SWIPE_DISTANCE_RATIO || e.velocityX > SWIPE_VELOCITY;
          const target = index.value + (goNext ? 1 : goPrev ? -1 : 0);

          offset.value = withTiming(-target * width, {
            duration: reduceMotion ? 0 : 250,
            easing: Easing.out(Easing.cubic),
          });

          if (target !== index.value) {
            index.value = target;
            runOnJS(setWeekIndex)(target);
          }
        }),
    [width, setWeekIndex, reduceMotion]
  );

  // An arrow starts the slide first and updates React after, like a swipe does. The next week is
  // already mounted, so it slides in at once while React mounts the week after it.
  const goTo = useCallback(
    (target: number) => {
      if (target === index.value) return;
      slideTo(index, offset, target, width, reduceMotion);
      setWeekIndex(target);
    },
    [index, offset, width, reduceMotion, setWeekIndex]
  );
  useImperativeHandle(controlRef, () => ({ goTo }));

  // Other week changes from outside (none today) still slide to it
  useEffect(() => {
    if (index.value === weekIndex) return;
    index.value = weekIndex;
    offset.value = withTiming(-weekIndex * width, {
      duration: reduceMotion ? 0 : 250,
      easing: Easing.out(Easing.cubic),
    });
  }, [weekIndex]);

  return (
    <GestureDetector gesture={pan}>
      <View className="flex-1 overflow-hidden">
        {[weekIndex - 1, weekIndex, weekIndex + 1].map(i => (
          <Page key={i} pageIndex={i} offset={offset} width={width}>
            <WeekPage
              anchorWeek={anchorWeek}
              weekIndex={i}
              active={i === weekIndex}
              setSelectedEvent={setSelectedEvent}
              templateCounts={templateCounts}
              durations={durations}
              distances={distances}
              notes={notes}
              goalPills={goalPills}
              onGoTo={goTo}
            />
          </Page>
        ))}
      </View>
    </GestureDetector>
  );
};
