import React, { useEffect, useState } from "react";
import { BackHandler, Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SelectExercise } from "../../db/types";
import type { StepPart } from "../../workout/warmupTimer/clock";
import type { Step } from "../../workout/warmupTimer/queue";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { WARMUP_ORANGE } from "../warmups/ReadyWarmupCard";
import type { useWarmupTimer } from "./useWarmupTimer";

export type WarmupTimerProps = ReturnType<typeof useWarmupTimer> & {
  /** The section playing, e.g. "Warm-up" or "Main" */
  title: string;
  exerciseOf: (id: string) => SelectExercise | undefined;
  /** The done screen's Finish workout: the screen's own finish flow */
  onFinishWorkout?: () => void;
};

/** Seconds as m:ss ("7:40"); `formatClock` takes milliseconds, so it isn't used here */
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** A per-side step's side colours: left in warm-up orange, right in the app's blue */
export const RIGHT_BLUE = "#0A84FF";

/** The side label for the running part of a step, or "Both sides" for one coming up */
export const sideText = (step: Step, part?: StepPart | null) =>
  part === "left"
    ? "Left side"
    : part === "right"
      ? "Right side"
      : part === "switch"
        ? "Switch sides"
        : !part && step.perSide
          ? "Both sides"
          : null;

const ease = Easing.out(Easing.cubic);

/**
 * The full-screen warm-up timer: the step's picture, name and side, a big countdown, −5 s / pause
 * / +5 s, and a Next card with the upcoming exercise's picture and full name, then the break length
 * and Skip. On a break the middle says Rest, and the card shows the step the break leads to.
 * Hardware back does nothing, so a stray swipe can't throw the user out: ⌄ shrinks it to the bar,
 * ✕ stops it. The done screen stays until Finish workout or Back to list.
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
  part,
  totalLeft,
  breakSec,
  finishedSec,
  logged,
  backToList,
  onFinishWorkout,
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
  // In a break `step` is the one the break leads to; otherwise the card shows the step after this one
  const shown = step;
  const exercise = !inBreak && shown ? exerciseOf(shown.exerciseId) : undefined;
  const side = !inBreak && shown ? sideText(shown, part?.part) : null;
  const switching = part?.part === "switch";
  const sideColor = part?.part === "right" ? RIGHT_BLUE : WARMUP_ORANGE;
  const upNext = inBreak ? step : next;
  const upExercise = upNext ? exerciseOf(upNext.exerciseId) : undefined;
  const upDetail = upNext
    ? [sideText(upNext), upNext.setsTotal > 1 ? `Set ${upNext.setNumber} of ${upNext.setsTotal}` : null]
        .filter(Boolean)
        .join(" · ")
    : "";

  // Back (button or gesture) is swallowed while the player is full screen
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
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
      {/* Header: ⌄, where it is, the whole section's time left, ✕ and every step's progress */}
      <View className="gap-2 px-4 pt-2">
        <View className="flex-row items-center gap-2">
          {done ? (
            <View style={{ width: 44, height: 44 }} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Shrink to the bar"
              accessibilityHint="Pauses the timer and shows the workout list"
              onPress={pause}
              className="items-center justify-center active:opacity-60"
              style={{ width: 44, height: 44 }}
            >
              <Icon name="chevron-down" size={22} color="#a1a1a6" />
            </Pressable>
          )}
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
            accessibilityLabel="Stop timer"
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
            {`${title} done · ${clockText(finishedSec)}`}
          </P>
          <P className="text-center text-[17px] text-[#a1a1a6]">{`${logged} of ${total} logged`}</P>
          <View className="w-full gap-3 pt-6">
            {onFinishWorkout && <RealButton title="Finish workout" onPress={onFinishWorkout} />}
            <RealButton variant="neutral" title="Back to list" onPress={backToList} />
          </View>
        </Animated.View>
      ) : (
        <>
          <View className="flex-1 justify-center gap-3 px-5">
            {exercise && (
              // A square as tall as the old full-width photo, so the countdown stays where it was
              <View className="overflow-hidden rounded-3xl self-center" style={{ width: 240 }}>
                <Picture exercise={exercise} shape="square" />
              </View>
            )}
            {inBreak ? (
              <P className="text-center text-[34px] text-white" fontFamily="Rubik-ExtraBold">
                Rest
              </P>
            ) : (
              <View className="gap-1">
                <P
                  className="text-[28px] leading-[34px] text-white"
                  fontFamily="Rubik-Bold"
                  numberOfLines={2}
                >
                  {exercise?.name ?? title}
                </P>
                {side && (
                  <P
                    className="text-[15px] uppercase tracking-wider"
                    fontFamily="Rubik-Bold"
                    style={{ color: sideColor }}
                  >
                    {switching ? "⇄ Switch sides" : side}
                  </P>
                )}
                {shown && shown.setsTotal > 1 && (
                  <P className="text-[15px] text-[#a1a1a6]">{`Set ${shown.setNumber} of ${shown.setsTotal}`}</P>
                )}
              </View>
            )}

            <P
              className="text-center text-[96px] leading-[108px] text-white"
              fontFamily="Rubik-ExtraBold"
              style={{ fontVariant: ["tabular-nums"] }}
              numberOfLines={1}
              accessibilityLiveRegion="polite"
            >
              {switching ? String(part!.left) : clockText(part?.left ?? left)}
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

          {/* Next card: the upcoming exercise with its picture and full name, then the break
              length (opens − / +) and Skip */}
          <View className="mx-4 mb-3 gap-3 rounded-2xl p-3" style={{ backgroundColor: "#1c1c1e" }}>
            {upNext && (
              <View className="flex-row items-center gap-4">
                {upExercise && (
                  <View className="overflow-hidden rounded-2xl" style={{ width: 96, height: 96 }}>
                    <Picture exercise={upExercise} shape="square" />
                  </View>
                )}
                <View className="flex-1 gap-1">
                  <P
                    className="text-[13px] uppercase tracking-wider text-[#a1a1a6]"
                    fontFamily="Rubik-Bold"
                  >
                    Next
                  </P>
                  <P className="text-[20px] leading-[25px] text-white" fontFamily="Rubik-Bold">
                    {upExercise?.name ?? "Next exercise"}
                  </P>
                  {upDetail !== "" && (
                    <P className="text-[14px] text-[#a1a1a6]">{upDetail}</P>
                  )}
                </View>
              </View>
            )}
            <View className="flex-row items-center gap-3">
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
              <View className="flex-1" />
              {/* Down here, away from pause, so a missed tap doesn't skip a step */}
              <RealButton variant="neutral" size="pillSm" title="Skip" icon="skip" onPress={skip} />
            </View>
          </View>
        </>
      )}
    </Animated.View>
  );
};
