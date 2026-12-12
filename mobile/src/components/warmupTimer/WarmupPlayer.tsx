import React, { useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SelectExercise } from "../../db/types";
import type { Step } from "../../workout/warmupTimer/queue";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { WARMUP_ORANGE } from "../warmups/ReadyWarmupCard";
import type { useWarmupTimer } from "./useWarmupTimer";

export type WarmupTimerProps = ReturnType<typeof useWarmupTimer> & {
  /** The warm-up's title, e.g. "Warm-up" or "Legs warm-up" */
  title: string;
  exerciseOf: (id: string) => SelectExercise | undefined;
};

/** Seconds as m:ss ("7:40"); `formatClock` takes milliseconds, so it isn't used here */
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export const sideText = (step: Step) =>
  step.side === "left" ? "Left side" : step.side === "right" ? "Right side" : null;

const ease = Easing.out(Easing.cubic);

/** "Right side" when the next step is the same set's right side, else the next exercise's name */
const nextText = (
  step: Step | null,
  next: Step | null,
  exerciseOf: WarmupTimerProps["exerciseOf"]
) => {
  if (!next) return "Last one";
  if (
    step &&
    next.side === "right" &&
    next.workoutExerciseId === step.workoutExerciseId &&
    next.setNumber === step.setNumber
  )
    return "Right side";
  return exerciseOf(next.exerciseId)?.name ?? "Next exercise";
};

/**
 * The full-screen warm-up timer: the step's picture, name and side, a big countdown, −5 s / pause
 * / +5 s, and a Next strip with the break length and Skip. A break shows the step after it. Hardware back pauses it into the bar.
 */
export const WarmupPlayer = ({
  title,
  exerciseOf,
  phase,
  step,
  next,
  position,
  total,
  left,
  totalLeft,
  breakSec,
  finishedSec,
  pause,
  adjust,
  skip,
  stop,
  setBreakSec,
}: WarmupTimerProps) => {
  const insets = useSafeAreaInsets();
  const [editBreak, setEditBreak] = useState(false);
  const done = finishedSec != null;
  const inBreak = phase === "break";
  // In a break `step` is the one the break leads to
  const shown = step;
  const exercise = shown ? exerciseOf(shown.exerciseId) : undefined;
  const side = shown ? sideText(shown) : null;

  // The hook's callbacks change on every tick; a ref keeps the listener from re-subscribing
  const onBack = useRef(() => {});
  // The done screen closes by itself
  onBack.current = done ? () => {} : pause;
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const progress = done ? 1 : total ? Math.max(0, position - 1) / total : 0;

  return (
    <Animated.View
      entering={FadeIn.duration(220).easing(ease)}
      exiting={FadeOut.duration(180)}
      className="absolute inset-0 bg-background"
      style={{ zIndex: 20, paddingTop: insets.top, paddingBottom: insets.bottom }}
      accessibilityViewIsModal
    >
      {/* Header: where it is, the whole warm-up's time left, ✕ and every step's progress */}
      <View className="gap-2 px-4 pt-2">
        <View className="flex-row items-center gap-2">
          <P
            className="flex-1 text-[13px] uppercase tracking-wider text-[#a1a1a6]"
            fontFamily="Rubik-Medium"
            numberOfLines={1}
          >
            {`${title} · ${done ? total : position} of ${total}`}
          </P>
          {!done && (
            <P className="text-[15px] text-[#a1a1a6]" style={{ fontVariant: ["tabular-nums"] }}>
              {clockText(totalLeft)}
            </P>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Stop warm-up"
            onPress={stop}
            className="items-center justify-center active:opacity-60"
            style={{ width: 44, height: 44 }}
          >
            <Icon name="close" size={20} color="#a1a1a6" />
          </Pressable>
        </View>
        <View
          className="overflow-hidden rounded-full"
          style={{ height: 4, backgroundColor: "#2c2c2e" }}
        >
          <View
            style={{ height: 4, width: `${progress * 100}%`, backgroundColor: WARMUP_ORANGE }}
          />
        </View>
      </View>

      {done ? (
        <Animated.View
          entering={FadeIn.duration(280).easing(ease)}
          className="flex-1 items-center justify-center gap-4 px-6"
          accessibilityLiveRegion="polite"
        >
          <Icon name="check-circle" size={64} color={WARMUP_ORANGE} />
          <P className="text-center text-[28px] text-white" fontFamily="Rubik-Bold">
            {`Warm-up done · ${clockText(finishedSec)}`}
          </P>
        </Animated.View>
      ) : (
        <>
          <View className="flex-1 justify-center gap-3 px-5">
            {inBreak && (
              <P
                className="text-[15px] uppercase tracking-wider text-[#a1a1a6]"
                fontFamily="Rubik-Bold"
              >
                Break
              </P>
            )}
            {exercise && (
              // A square as tall as the old full-width photo, so the countdown stays where it was
              <View
                className="overflow-hidden rounded-3xl self-center"
                style={{ width: inBreak ? 160 : 240 }}
              >
                <Picture exercise={exercise} shape="square" />
              </View>
            )}
            <View className="gap-1">
              <P
                className={
                  inBreak ? "text-[22px] text-white" : "text-[28px] leading-[34px] text-white"
                }
                fontFamily="Rubik-Bold"
                numberOfLines={2}
              >
                {exercise?.name ?? "Warm-up"}
              </P>
              {side && (
                <P
                  className="text-[15px] uppercase tracking-wider"
                  fontFamily="Rubik-Bold"
                  style={{ color: WARMUP_ORANGE }}
                >
                  {side}
                </P>
              )}
              {!inBreak && shown && shown.setsTotal > 1 && (
                <P className="text-[15px] text-[#a1a1a6]">{`Set ${shown.setNumber} of ${shown.setsTotal}`}</P>
              )}
            </View>

            <P
              className="text-center text-[96px] leading-[108px] text-white"
              fontFamily="Rubik-ExtraBold"
              style={{ fontVariant: ["tabular-nums"] }}
              numberOfLines={1}
              accessibilityLiveRegion="polite"
            >
              {clockText(left)}
            </P>

            {/* − / + hide in a break; their columns stay so the pause button doesn't move */}
            <View className="flex-row items-center gap-3">
              <View className="flex-1 items-end">
                {!inBreak && (
                  <RealButton
                    variant="neutral"
                    icon="remove"
                    title="5 s"
                    accessibilityLabel="5 seconds less"
                    onPress={() => adjust(-5)}
                  />
                )}
              </View>
              <RealButton
                color={WARMUP_ORANGE}
                icon="pause"
                accessibilityLabel="Pause"
                onPress={pause}
              />
              <View className="flex-1 items-start">
                {!inBreak && (
                  <RealButton
                    variant="neutral"
                    icon="add"
                    title="5 s"
                    accessibilityLabel="5 seconds more"
                    onPress={() => adjust(5)}
                  />
                )}
              </View>
            </View>
          </View>

          {/* Next-up strip; "break 5 s" opens − / + for the break length, then Skip */}
          <View
            className="flex-row items-center gap-3 px-4 py-3 mx-4 mb-3 rounded-2xl"
            style={{ backgroundColor: "#1c1c1e" }}
          >
            <P className="flex-1 text-[15px] text-[#a1a1a6]" numberOfLines={1}>
              {"Next: "}
              <P className="text-[15px] text-white" fontFamily="Rubik-Medium">
                {nextText(step, next, exerciseOf)}
              </P>
            </P>
            {editBreak && (
              <Animated.View
                entering={FadeIn.duration(200).easing(ease)}
                className="flex-row gap-2"
              >
                <RealButton
                  variant="neutral"
                  size="pillSm"
                  icon="remove"
                  accessibilityLabel="Shorter break"
                  disabled={breakSec <= 0}
                  onPress={() => setBreakSec(breakSec - 5)}
                />
                <RealButton
                  variant="neutral"
                  size="pillSm"
                  icon="add"
                  accessibilityLabel="Longer break"
                  disabled={breakSec >= 60}
                  onPress={() => setBreakSec(breakSec + 5)}
                />
              </Animated.View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Break ${breakSec} seconds`}
              accessibilityHint="Changes the break between steps"
              onPress={() => setEditBreak(e => !e)}
              hitSlop={8}
              className="active:opacity-60"
            >
              <P
                className="text-[15px]"
                fontFamily="Rubik-Medium"
                style={{
                  color: editBreak ? WARMUP_ORANGE : "#a1a1a6",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {`break ${breakSec} s`}
              </P>
            </Pressable>
            {/* Down here, away from pause, so a missed tap doesn't skip a step */}
            <RealButton variant="neutral" size="pillSm" title="Skip" icon="skip" onPress={skip} />
          </View>
        </>
      )}
    </Animated.View>
  );
};
