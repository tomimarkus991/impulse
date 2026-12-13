import React, { useEffect, useState } from "react";
import { BackHandler, Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SelectExercise } from "../../db/types";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { WARMUP_ORANGE } from "../warmups/ReadyWarmupCard";
import { ProgressRing } from "./ProgressRing";
import { clockText, RIGHT_BLUE, sideText } from "./text";
import { TimerInfoSheet } from "./TimerInfoSheet";
import type { useWarmupTimer } from "./useWarmupTimer";

export { clockText, sideText } from "./text";

export type WarmupTimerProps = ReturnType<typeof useWarmupTimer> & {
  /** The section playing, e.g. "Warm-up" or "Main" */
  title: string;
  exerciseOf: (id: string) => SelectExercise | undefined;
  /** Every exercise, for ⓘ's progression steps */
  allExercises?: SelectExercise[];
  /** The done screen's Finish workout: the screen's own finish flow */
  onFinishWorkout?: () => void;
};

const ease = Easing.out(Easing.cubic);
const PICTURE = 240;
const RING_STROKE = 8;
const RING = PICTURE + 2 * (RING_STROKE + 6);

/** A big lipped control with a bigger icon than RealButton's own (⏮ ❚❚ ⏭) */
const BigControl = ({
  icon,
  label,
  onPress,
  main = false,
  flip = false,
}: {
  icon: "skip" | "pause" | "play";
  label: string;
  onPress: () => void;
  main?: boolean;
  flip?: boolean;
}) => (
  <RealButton
    variant="neutral"
    color={main ? WARMUP_ORANGE : undefined}
    accessibilityLabel={label}
    onPress={onPress}
  >
    <View
      className="items-center justify-center"
      style={{ width: main ? 64 : 36, transform: flip ? [{ scaleX: -1 }] : undefined }}
    >
      <Icon name={icon} size={main ? 30 : 26} color={main ? "#fff" : "#E5E5E7"} />
    </View>
  </RealButton>
);

/**
 * The full-screen section timer: ⌄ (to the bar), "MAIN · 3 of 15", the time left and ✕; the
 * exercise's round picture in a ring of the step's time (two halves for a per-side step), ⓘ for
 * its info; the centred name and side; a big countdown with small −5 s / +5 s; ⏮ ❚❚ ⏭; and a Next
 * card with the break length. On a break the middle says Rest. Every resume starts with a
 * "Get ready" 3 · 2 · 1. Hardware back does nothing, so a
 * stray swipe can't throw the user out. The done screen stays until Finish workout or Back to list.
 */
export const WarmupPlayer = ({
  title,
  exerciseOf,
  allExercises,
  phase,
  step,
  next,
  position,
  total,
  left,
  part,
  paused,
  getReady,
  totalLeft,
  breakSec,
  finishedSec,
  logged,
  backToList,
  onFinishWorkout,
  pause,
  minimize,
  resume,
  back,
  adjust,
  skip,
  stop,
  setBreakSec,
}: WarmupTimerProps) => {
  const insets = useSafeAreaInsets();
  const [editBreak, setEditBreak] = useState(false);
  const [info, setInfo] = useState(false);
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
  const shownLeft = part?.left ?? left;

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
              onPress={minimize}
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
            {/* The round picture in its ring; ⓘ in the corner, under ✕ */}
            <View className="items-center">
              <View style={{ width: RING, height: RING }} className="items-center justify-center">
                {!inBreak && (
                  <View className="absolute inset-0">
                    <ProgressRing
                      size={RING}
                      stroke={RING_STROKE}
                      progress={part?.ring ?? 0}
                      split={part?.split ?? null}
                      color={WARMUP_ORANGE}
                      rightColor={RIGHT_BLUE}
                    />
                  </View>
                )}
                <View
                  className="overflow-hidden"
                  style={{
                    width: PICTURE,
                    height: PICTURE,
                    borderRadius: PICTURE / 2,
                    backgroundColor: "#2c2c2b",
                  }}
                >
                  {exercise && <Picture exercise={exercise} shape="square" />}
                </View>
              </View>
              {exercise && (
                <View className="absolute right-0 top-0">
                  <RealButton
                    variant="neutral"
                    size="pill"
                    accessibilityLabel={`About ${exercise.name}`}
                    onPress={() => {
                      pause();
                      setInfo(true);
                    }}
                  >
                    <P className="text-[20px] text-[#E5E5E7]" fontFamily="Rubik-Bold">
                      i
                    </P>
                  </RealButton>
                </View>
              )}
            </View>

            {inBreak ? (
              <P className="text-center text-[34px] text-white" fontFamily="Rubik-ExtraBold">
                Rest
              </P>
            ) : (
              <View className="items-center gap-1">
                <P
                  className="text-center text-[28px] leading-[34px] text-white"
                  fontFamily="Rubik-Bold"
                  numberOfLines={2}
                >
                  {exercise?.name ?? title}
                </P>
                {side && (
                  <P
                    className="text-center text-[15px] uppercase tracking-wider"
                    fontFamily="Rubik-Bold"
                    style={{ color: sideColor }}
                  >
                    {switching ? "⇄ Switch sides" : side}
                  </P>
                )}
                {shown && shown.setsTotal > 1 && (
                  <P className="text-center text-[15px] text-[#a1a1a6]">{`Set ${shown.setNumber} of ${shown.setsTotal}`}</P>
                )}
              </View>
            )}

            <P
              className="text-center text-[88px] leading-[100px] text-white"
              fontFamily="Rubik-ExtraBold"
              style={{ fontVariant: ["tabular-nums"], color: switching ? WARMUP_ORANGE : "#fff" }}
              numberOfLines={1}
              accessibilityLiveRegion="polite"
            >
              {switching ? String(shownLeft) : clockText(shownLeft)}
            </P>

            {/* Small − / + under the clock; hidden in a break, their row stays so nothing jumps */}
            <View className="flex-row justify-center gap-3" style={{ minHeight: 36 }}>
              {!inBreak && (
                <>
                  <RealButton
                    variant="neutral"
                    size="pillSm"
                    icon="remove"
                    title="5 s"
                    accessibilityLabel="5 seconds less"
                    onPress={() => adjust(-5)}
                  />
                  <RealButton
                    variant="neutral"
                    size="pillSm"
                    icon="add"
                    title="5 s"
                    accessibilityLabel="5 seconds more"
                    onPress={() => adjust(5)}
                  />
                </>
              )}
            </View>

            <View className="flex-row items-center justify-center gap-5 pt-2">
              <BigControl
                icon="skip"
                flip
                label="Back: restart this step, or the step before"
                onPress={back}
              />
              <BigControl
                icon={paused ? "play" : "pause"}
                main
                label={paused ? "Resume" : "Pause"}
                onPress={paused ? resume : pause}
              />
              <BigControl icon="skip" label="Skip to the next step" onPress={skip} />
            </View>
          </View>

          {/* Next card: the upcoming exercise with its picture and full name, then the break
              length (opens − / +) */}
          <View className="mx-4 mb-3 gap-3 rounded-2xl p-3" style={{ backgroundColor: "#2c2c2b" }}>
            {upNext && (
              <View className="flex-row items-center gap-4">
                {upExercise && (
                  <View className="overflow-hidden rounded-2xl" style={{ width: 72, height: 72 }}>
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
                  <P className="text-[18px] leading-[23px] text-white" fontFamily="Rubik-Bold">
                    {upExercise?.name ?? "Next exercise"}
                  </P>
                  {upDetail !== "" && <P className="text-[14px] text-[#a1a1a6]">{upDetail}</P>}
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
            </View>
          </View>
        </>
      )}
      {/* Get ready: 3 · 2 · 1 over the player before every resume */}
      {getReady != null && !done && (
        <Animated.View
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(150)}
          pointerEvents="none"
          className="absolute inset-0 items-center justify-center"
          style={{ backgroundColor: "rgba(0,0,0,0.72)" }}
          accessibilityLiveRegion="assertive"
        >
          <P
            className="text-[22px] uppercase tracking-wider text-white"
            fontFamily="Rubik-Bold"
          >
            Get ready
          </P>
          <Animated.View key={getReady} entering={FadeIn.duration(200).easing(ease)}>
            <P
              className="text-[160px] leading-[180px]"
              fontFamily="Rubik-ExtraBold"
              style={{ color: WARMUP_ORANGE, fontVariant: ["tabular-nums"] }}
            >
              {String(getReady)}
            </P>
          </Animated.View>
        </Animated.View>
      )}
      {info && exercise && (
        <TimerInfoSheet
          exercise={exercise}
          all={allExercises ?? []}
          left={shownLeft}
          onResume={() => {
            setInfo(false);
            resume();
          }}
        />
      )}
    </Animated.View>
  );
};
