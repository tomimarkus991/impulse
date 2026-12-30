import React, { useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SelectExercise } from "../../db/types";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { WARMUP_ORANGE } from "../warmups/ReadyWarmupCard";
import { AdjustButton } from "./AdjustButton";
import { ProgressRing } from "./ProgressRing";
import { RollingClock } from "./RollingClock";
import { clockText, RIGHT_BLUE, sideText } from "./text";
import { TimerInfoSheet } from "./TimerInfoSheet";
import { useLiveProgress } from "./useLiveProgress";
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
  /**
   * The section with exercises still open, e.g. "Main": the done screen then offers "On to Main"
   * (Back to list) instead of Finish workout. Null when every exercise is done or skipped.
   */
  nextSection?: string | null;
};

const ease = Easing.out(Easing.cubic);

/** Get ready's number: settles in from a little bigger, fading up (eased, no bounce) */
const numberIn = () => {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ scale: 1.3 }] },
    animations: {
      opacity: withTiming(1, { duration: 220, easing: ease }),
      transform: [{ scale: withTiming(1, { duration: 320, easing: ease }) }],
    },
  };
};
/** ...while the one before it shrinks away under it, so the two cross instead of blinking */
const numberOut = () => {
  "worklet";
  return {
    initialValues: { opacity: 1, transform: [{ scale: 1 }] },
    animations: {
      opacity: withTiming(0, { duration: 200, easing: ease }),
      transform: [{ scale: withTiming(0.7, { duration: 200, easing: ease }) }],
    },
  };
};
const RING_STROKE = 8;
/** The ring's room around the picture */
const RING_PAD = 2 * (RING_STROKE + 6);
/** The ring's size where there's room; a short screen shrinks it to fit, down to RING_MIN */
const RING_MAX = 240 + RING_PAD;
const RING_MIN = 160;
/** The gap between the ring and the rest of the middle column (gap-3) */
const MIDDLE_GAP = 12;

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
 * The full-screen section timer: "MAIN · 3 of 15", the time left and ⌄ (to the bar, paused); the
 * exercise's round picture in a ring of the step's time (two halves for a per-side step), ⓘ for
 * its info; the centred name and side; a big countdown with small −5 s / +5 s; ⏮ ❚❚ ⏭; and a
 * Next card. A break shows the exercise it leads to, big, under "Rest · up next". Every resume
 * starts with a "Get ready" 3 · 2 · 1, with Skip to start at once. Hardware back does nothing, so
 * a stray swipe can't throw the user out. The done screen stays until Finish workout or Back to
 * list.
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
  way,
  rightSec,
  paused,
  getReady,
  skipGetReady,
  totalLeft,
  sectionProgress,
  motion,
  finishedSec,
  logged,
  backToList,
  onFinishWorkout,
  nextSection,
  pause,
  minimize,
  resume,
  back,
  adjust,
  skip,
}: WarmupTimerProps) => {
  const insets = useSafeAreaInsets();
  // ⓘ's exercise: the step's, or in a break the one it leads to
  const [info, setInfo] = useState<SelectExercise | null>(null);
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
    ? [
        sideText(upNext),
        upNext.setsTotal > 1 ? `Set ${upNext.setNumber} of ${upNext.setsTotal}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  // A both-ways drill counts each half down on its own
  const shownLeft = way?.left ?? part?.left ?? left;
  const turning = !!way?.turning;
  const wayLabel = !way
    ? null
    : turning
      ? "⟲ Change direction"
      : way.way === "one"
        ? "↻ One way"
        : "↺ Other way";
  // A per-side drill keeps its side in front: "Left side · ↻ One way"
  const label = wayLabel
    ? part?.part === "left" || part?.part === "right"
      ? `${side} · ${wayLabel}`
      : wayLabel
    : switching
      ? "⇄ Switch sides"
      : side;
  const labelColor = turning ? WARMUP_ORANGE : way?.way === "other" ? RIGHT_BLUE : sideColor;
  // In a both-ways drill's first half the other way comes next
  const turnNext = !inBreak && way?.way === "one";
  // On the left side (and in the switch) the right side comes next, not the next exercise
  const switchNext =
    !inBreak && !turnNext && rightSec != null && (part?.part === "left" || part?.part === "switch");
  // What ⓘ opens: the step's exercise, or in a break the next one, read while the break runs
  const infoFor = inBreak ? upExercise : exercise;

  // A break that ends with ⓘ open waits: the step starts paused, and closing the info resumes it
  const prevPhase = useRef(phase);
  useEffect(() => {
    if (info && prevPhase.current === "break" && phase === "step" && !paused) pause();
    prevPhase.current = phase;
  }, [phase, info, paused, pause]);

  // Back (button or gesture) is swallowed while the player is full screen
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, []);

  const progress = useLiveProgress({
    value: done ? 1 : sectionProgress,
    at: motion.at,
    rate: done ? 0 : motion.sectionRate,
  });
  // A full-width fill scaled from the left: a transform moves by fractions of a pixel, where an
  // animated width snapped to whole pixels and crept in visible hops
  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));

  // The ring takes what the middle column has left after the name, clock and controls. It only
  // shrinks during a session, so a longer name or a "Set 2 of 3" line can't make it jump back up.
  const [middleH, setMiddleH] = useState(0);
  const [restH, setRestH] = useState(0);
  const [ring, setRing] = useState(RING_MAX);
  useEffect(() => {
    if (!middleH || !restH) return;
    const fit = Math.max(RING_MIN, Math.min(RING_MAX, Math.floor(middleH - restH - MIDDLE_GAP)));
    setRing(r => Math.min(r, fit));
  }, [middleH, restH]);
  const picture = ring - RING_PAD;

  return (
    <Animated.View
      entering={FadeIn.duration(220).easing(ease)}
      exiting={FadeOut.duration(180)}
      className="absolute inset-0 bg-background"
      style={{ zIndex: 20, paddingTop: insets.top, paddingBottom: insets.bottom }}
      accessibilityViewIsModal
    >
      {/* Header: where it is, the whole section's time left, ⌄ on the right, and the section's
          progress. No ✕: leaving always pauses (⌄), and the paused bar stops */}
      <View className="gap-2 px-4 pt-2">
        <View className="flex-row items-center gap-2" style={{ minHeight: 44 }}>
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
          {!done && (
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
        </View>
        <View
          className="overflow-hidden rounded-full"
          style={{ height: 4, backgroundColor: "#2c2c2e" }}
        >
          <Animated.View
            style={[
              { height: 4, backgroundColor: WARMUP_ORANGE, transformOrigin: "left" },
              barStyle,
            ]}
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
            {nextSection ? (
              <RealButton title={`On to ${nextSection}`} onPress={backToList} />
            ) : (
              <>
                {onFinishWorkout && <RealButton title="Finish workout" onPress={onFinishWorkout} />}
                <RealButton variant="neutral" title="Back to list" onPress={backToList} />
              </>
            )}
          </View>
        </Animated.View>
      ) : (
        <>
          <View
            className="flex-1 justify-center gap-3 px-5"
            onLayout={e => setMiddleH(e.nativeEvent.layout.height)}
          >
            {/* The round picture in its ring; ⓘ in the corner, under ⌄ */}
            <View className="items-center">
              <View style={{ width: ring, height: ring }} className="items-center justify-center">
                {!inBreak && (
                  <View className="absolute inset-0">
                    <ProgressRing
                      size={ring}
                      stroke={RING_STROKE}
                      progress={way?.ring ?? part?.ring ?? 0}
                      at={motion.at}
                      rate={motion.ringRate}
                    />
                  </View>
                )}
                <View
                  className="overflow-hidden"
                  style={{
                    width: picture,
                    height: picture,
                    borderRadius: picture / 2,
                    backgroundColor: "#2c2c2b",
                  }}
                >
                  {/* In a break, the exercise it leads to, so the break already shows what's next */}
                  {infoFor && <Picture exercise={infoFor} shape="square" />}
                </View>
              </View>
              {infoFor && (
                <View className="absolute right-0 top-0">
                  <RealButton
                    variant="neutral"
                    size="pill"
                    accessibilityLabel={`About ${infoFor.name}`}
                    onPress={() => {
                      // A break keeps running while its next exercise is read
                      if (!inBreak) pause();
                      setInfo(infoFor);
                    }}
                  >
                    <P className="text-[20px] text-[#E5E5E7]" fontFamily="Rubik-Bold">
                      i
                    </P>
                  </RealButton>
                </View>
              )}
            </View>

            {/* Everything under the ring, measured so the ring can fit what's left */}
            <View className="gap-3" onLayout={e => setRestH(e.nativeEvent.layout.height)}>
              {inBreak ? (
                <View className="items-center gap-1">
                  <P
                    className="text-center text-[15px] uppercase tracking-wider text-[#a1a1a6]"
                    fontFamily="Rubik-Bold"
                  >
                    Rest · up next
                  </P>
                  <P
                    className="text-center text-[28px] leading-[34px] text-white"
                    fontFamily="Rubik-Bold"
                    numberOfLines={2}
                  >
                    {upExercise?.name ?? "Next exercise"}
                  </P>
                  {upDetail !== "" && (
                    <P className="text-center text-[15px] text-[#a1a1a6]">{upDetail}</P>
                  )}
                </View>
              ) : (
                <View className="items-center gap-1">
                  <P
                    className="text-center text-[28px] leading-[34px] text-white"
                    fontFamily="Rubik-Bold"
                    numberOfLines={2}
                  >
                    {exercise?.name ?? title}
                  </P>
                  {label && (
                    <P
                      className="text-center text-[15px] uppercase tracking-wider"
                      fontFamily="Rubik-Bold"
                      style={{ color: labelColor }}
                    >
                      {label}
                    </P>
                  )}
                  {shown && shown.setsTotal > 1 && (
                    <P className="text-center text-[15px] text-[#a1a1a6]">{`Set ${shown.setNumber} of ${shown.setsTotal}`}</P>
                  )}
                </View>
              )}

              <RollingClock
                seconds={shownLeft}
                part={[phase, shown?.exerciseId, shown?.setNumber, part?.part, way?.way].join(":")}
                format={switching ? String : clockText}
                color={switching ? WARMUP_ORANGE : "#fff"}
                className="text-center text-[88px] leading-[100px]"
              />

              {/* Small − / + under the clock; hidden in a break, their row stays so nothing jumps */}
              <View className="flex-row justify-center gap-3" style={{ minHeight: 36 }}>
                {!inBreak && (
                  <>
                    <AdjustButton delta={-5} onPress={() => adjust(-5)} />
                    <AdjustButton delta={5} onPress={() => adjust(5)} />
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
          </View>

          {/* Next card: the upcoming exercise with its picture and full name; a break already
              shows it big */}
          {turnNext && (
            <View className="mx-4 mb-3 rounded-2xl p-3" style={{ backgroundColor: "#2c2c2b" }}>
              <View className="flex-row items-center gap-4">
                <View
                  className="items-center justify-center rounded-2xl"
                  style={{ width: 72, height: 72, backgroundColor: "#3a3a39" }}
                >
                  <P className="text-[30px]" style={{ color: RIGHT_BLUE }} fontFamily="Rubik-Bold">
                    ↺
                  </P>
                </View>
                <View className="flex-1 gap-1">
                  <P
                    className="text-[13px] uppercase tracking-wider text-[#a1a1a6]"
                    fontFamily="Rubik-Bold"
                  >
                    Next
                  </P>
                  <P
                    className="text-[18px] leading-[23px]"
                    style={{ color: RIGHT_BLUE }}
                    fontFamily="Rubik-Bold"
                  >
                    Change direction
                  </P>
                  <P className="text-[14px] text-[#a1a1a6]">{`Other way · ${clockText(way!.otherSec)}`}</P>
                </View>
              </View>
            </View>
          )}
          {switchNext && (
            <View className="mx-4 mb-3 rounded-2xl p-3" style={{ backgroundColor: "#2c2c2b" }}>
              <View className="flex-row items-center gap-4">
                <View
                  className="items-center justify-center rounded-2xl"
                  style={{ width: 72, height: 72, backgroundColor: "#3a3a39" }}
                >
                  <P className="text-[30px]" style={{ color: RIGHT_BLUE }} fontFamily="Rubik-Bold">
                    ⇄
                  </P>
                </View>
                <View className="flex-1 gap-1">
                  <P
                    className="text-[13px] uppercase tracking-wider text-[#a1a1a6]"
                    fontFamily="Rubik-Bold"
                  >
                    Next
                  </P>
                  <P
                    className="text-[18px] leading-[23px]"
                    style={{ color: RIGHT_BLUE }}
                    fontFamily="Rubik-Bold"
                  >
                    Switch sides
                  </P>
                  <P className="text-[14px] text-[#a1a1a6]">{`Right side · ${clockText(rightSec!)}`}</P>
                </View>
              </View>
            </View>
          )}
          {upNext && !inBreak && !switchNext && !turnNext && (
            <View className="mx-4 mb-3 rounded-2xl p-3" style={{ backgroundColor: "#2c2c2b" }}>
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
            </View>
          )}
        </>
      )}
      {/* Get ready: 3 · 2 · 1 over the player before every resume */}
      {getReady != null && !done && (
        <Animated.View
          entering={FadeIn.duration(200).easing(ease)}
          exiting={FadeOut.duration(200).easing(ease)}
          pointerEvents="box-none"
          className="absolute inset-0 items-center justify-center"
          style={{ backgroundColor: "rgba(0,0,0,0.72)" }}
          accessibilityLiveRegion="assertive"
        >
          <P className="text-[22px] uppercase tracking-wider text-white" fontFamily="Rubik-Bold">
            Get ready
          </P>
          {/* The numbers sit on top of each other, so the old one fades out as the next comes in */}
          <View style={{ height: 180, alignSelf: "stretch" }}>
            <Animated.View
              key={getReady}
              entering={numberIn}
              exiting={numberOut}
              className="absolute inset-0 items-center justify-center"
            >
              <P
                className="text-[160px] leading-[180px]"
                fontFamily="Rubik-ExtraBold"
                style={{ color: WARMUP_ORANGE, fontVariant: ["tabular-nums"] }}
              >
                {String(getReady)}
              </P>
            </Animated.View>
          </View>
          <RealButton
            size="pill"
            variant="neutral"
            title="Skip"
            accessibilityLabel="Skip the countdown"
            onPress={skipGetReady}
          />
        </Animated.View>
      )}
      {info && (
        <TimerInfoSheet
          exercise={info}
          all={allExercises ?? []}
          left={shownLeft}
          inBreak={inBreak && !paused}
          onResume={() => {
            setInfo(null);
            if (paused) resume();
          }}
        />
      )}
    </Animated.View>
  );
};
