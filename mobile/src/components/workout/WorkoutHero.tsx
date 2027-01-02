import { Icon } from "../ui/Icon";
import { format } from "date-fns";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatClock } from "../../workout/formatClock";
import { formatPause } from "../../workout/pauseSummary";
import { activeMs, isPaused, WorkoutTiming } from "../../workout/pause";
import { endRestTimer, extendRestTimer } from "../../workout/restTimerStore";
import { useRestTimer } from "../../workout/useRestTimer";
import { P } from "../P";
import { PresetName } from "../presets/PresetEmoji";
import { withEmoji } from "../../utils/presetEmoji";
import { HeroBackdrop, HeroIconButton } from "../presets/PresetHero";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { ReadinessBadge } from "./Battery";
import type { HintRef } from "../hints/hintController";

/** Time trained so far, ticking each second; it stands still while paused or once finished. */
export const useWorkoutClock = (timing: WorkoutTiming) => {
  const [now, setNow] = useState(() => Date.now());
  const still = !!timing.finishedAt || isPaused(timing);
  useEffect(() => {
    if (still) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [still]);
  return formatClock(activeMs(timing, now));
};

/**
 * How long the workout has been paused, re-read once a minute (the clock above stands still
 * while paused); null while running.
 */
export const usePausedFor = (pausedAt: string | null) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!pausedAt) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(tick);
  }, [pausedAt]);
  return pausedAt ? Math.max(0, now - Date.parse(pausedAt)) : null;
};

/** "Paused 1 h 20 min" once a pause passes a minute; null before that or while running */
export const pausedForText = (pausedFor: number | null) =>
  pausedFor != null && pausedFor >= 60_000 ? `Paused ${formatPause(pausedFor)}` : null;

type ClockSource = WorkoutTiming & { status: string };

/**
 * The header's clock text: "12:34", "12:34 · Paused", or "" for a cancelled session.
 * It ticks here, in the header, so the workout's cards don't redraw every second.
 */
const useClockText = (workout: ClockSource) => {
  const elapsed = useWorkoutClock(workout);
  const pausedFor = usePausedFor(workout.status === "active" ? workout.pausedAt : null);
  const isActive = workout.status === "active";
  if (isActive && isPaused(workout)) {
    const long = pausedForText(pausedFor);
    return long ? long.replace("Paused ", "Paused · ") : `${elapsed} · Paused`;
  }
  return isActive || workout.finishedAt ? elapsed : "";
};

/**
 * A bar that glides to its new value instead of jumping. `linear` suits a countdown that
 * updates every second (each step blends into the next); the default eases out for set progress.
 */
// Rest is green everywhere, so it never reads as set progress (white)
const REST_GREEN = "#30D158";

const ProgressBar = ({
  ratio,
  height,
  linear,
  rest,
}: {
  ratio: number;
  height: number;
  linear?: boolean;
  /** A rest countdown: green on a darker track */
  rest?: boolean;
}) => {
  const reduceMotion = useReducedMotion();
  const target = Math.min(1, Math.max(0, ratio)) * 100;
  const width = useSharedValue(target);
  useEffect(() => {
    width.value = reduceMotion
      ? target
      : withTiming(
          target,
          linear
            ? { duration: 1000, easing: Easing.linear }
            : { duration: 450, easing: Easing.out(Easing.cubic) }
        );
  }, [target, linear, reduceMotion, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return (
    <View
      className="overflow-hidden rounded-full"
      style={{ height, backgroundColor: rest ? "rgba(0,0,0,0.3)" : "rgba(255,255,255,0.25)" }}
    >
      <Animated.View
        className="h-full rounded-full"
        style={[{ backgroundColor: rest ? REST_GREEN : "#fff" }, fill]}
      />
    </View>
  );
};

/** `color` (hex or `rgb(...)`) with `over` laid on top at `alpha`, as one solid colour */
const mix = (color: string, over: [number, number, number], alpha: number) => {
  const rgb = color.match(/\d+/g);
  const n = parseInt(color.replace("#", "").slice(0, 6), 16);
  const from = color.startsWith("rgb")
    ? rgb!.slice(0, 3).map(Number)
    : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const ch = from.map((c, i) => Math.round(c * (1 - alpha) + over[i] * alpha));
  return `rgb(${ch.join(",")})`;
};
const WHITE: [number, number, number] = [255, 255, 255];
const BLACK: [number, number, number] = [0, 0, 0];

/**
 * A pressable button for the preset-coloured bars: its face is the colour under it lifted a
 * little, so it nearly blends in, and its lip is the face 60 % darker. Solid, so the drifting
 * balls don't show through.
 */
const BarPill = ({
  title,
  label,
  base,
  wide = false,
  onPress,
}: {
  title: string;
  label?: string;
  /** The colour the pill sits on */
  base: string;
  /** Shares a row with its neighbours and is taller, for the hero's rest panel */
  wide?: boolean;
  onPress: () => void;
}) => {
  const [pressed, setPressed] = useState(false);
  const face = mix(base, WHITE, 0.1);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={4}
      style={wide ? { flex: 1 } : undefined}
    >
      <Lip
        pressed={pressed}
        lip={3}
        sink={2}
        color={pressed ? mix(base, WHITE, 0.16) : face}
        lipColor={mix(face, BLACK, 0.5)}
        radius={wide ? 12 : 10}
        height={wide ? 42 : 32}
        faceStyle={{ alignItems: "center", justifyContent: "center", paddingHorizontal: 12 }}
      >
        <P
          className={wide ? "text-[16px] text-white" : "text-[14px] text-white"}
          fontFamily="Rubik-SemiBold"
        >
          {title}
        </P>
      </Lip>
    </Pressable>
  );
};

const restLabel = (secondsLeft: number) => `Rest ${formatClock(secondsLeft * 1000)} left`;

/**
 * The rest countdown with −30 s, +30 s and Skip; nothing when no timer runs. In the hero it is the
 * biggest thing on screen: a large countdown, what's next, and a bar that drains.
 */
const RestStrip = ({
  compact,
  color,
  workoutClock,
  upNext,
}: {
  compact?: boolean;
  color: string;
  /** The slim bar's workout time, small under the countdown, so it stays in view while resting */
  workoutClock?: string;
  /** What comes next ("Next: Pull-up · Set 2 of 3 · 8–10 reps · +10 kg"), read live */
  upNext?: string | null;
}) => {
  const { timer, secondsLeft } = useRestTimer();
  if (!timer) return null;
  const left = formatClock(secondsLeft * 1000);
  // The hero's rest panel darkens the colour by 22 %; the slim bar is the plain colour
  const base = compact ? color : mix(color, BLACK, 0.22);
  const wide = !compact;
  const buttons = (
    <>
      <BarPill
        title="−30 s"
        label="Take off 30 seconds"
        base={base}
        wide={wide}
        onPress={() => extendRestTimer(-30)}
      />
      <BarPill
        title="+30 s"
        label="Add 30 seconds"
        base={base}
        wide={wide}
        onPress={() => extendRestTimer(30)}
      />
      <BarPill
        title="Skip"
        label="Skip rest"
        base={base}
        wide={wide}
        onPress={() => endRestTimer()}
      />
    </>
  );

  if (compact) {
    return (
      <Animated.View
        entering={FadeIn.duration(200)}
        className="flex-row items-center gap-2"
        accessibilityLiveRegion="polite"
        accessibilityLabel={restLabel(secondsLeft)}
      >
        <Icon name="timer" size={18} color="#fff" />
        <View className="flex-1">
          <P
            className={`text-[26px] text-white ${workoutClock ? "leading-[28px]" : "leading-[30px]"}`}
            fontFamily="Rubik-ExtraBold"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {left}
          </P>
          {workoutClock ? (
            <P
              className="text-[11px] leading-[13px] text-white/80"
              fontFamily="Rubik-SemiBold"
              style={{ fontVariant: ["tabular-nums"] }}
              accessibilityLabel={`Workout ${workoutClock}`}
            >
              Workout {workoutClock}
            </P>
          ) : null}
        </View>
        {buttons}
      </Animated.View>
    );
  }

  const ratio = timer.totalSec ? secondsLeft / timer.totalSec : 0;
  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      exiting={FadeOut.duration(200)}
      className="gap-2 p-4 mt-4 rounded-[18px]"
      style={{ backgroundColor: "rgba(0,0,0,0.22)" }}
      accessibilityLiveRegion="polite"
      accessibilityLabel={restLabel(secondsLeft)}
    >
      <View className="flex-row items-center gap-2">
        <Icon name="timer" size={16} color="#fff" />
        <P className="text-[13px] uppercase tracking-wider text-white" fontFamily="Rubik-Bold">
          Rest
        </P>
        {(upNext ?? timer.body) ? (
          <P className="flex-1 text-[15px] text-right text-white/80" numberOfLines={2}>
            {upNext ?? timer.body}
          </P>
        ) : null}
      </View>
      {/* The countdown gets the whole width, so it never wraps; the buttons sit in their own row */}
      <P
        className="text-[56px] leading-[62px] text-white"
        fontFamily="Rubik-ExtraBold"
        style={{ fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
      >
        {left}
      </P>
      <ProgressBar ratio={ratio} height={6} linear rest />
      <View className="flex-row gap-2 mt-1">{buttons}</View>
    </Animated.View>
  );
};

type HeroProps = {
  title: string;
  /** The preset's emoji, beside or above the title */
  emoji?: string | null;
  color: string;
  /** Its clock ticks in the header */
  workout: ClockSource;
  active: boolean;
  /** The clock stands still and Finish turns into Resume */
  paused?: boolean;
  onResume?: () => void;
  /** Set once the workout is finished: shows a green "Finished" label with when */
  finishedAt: string | null;
  /** The latest readiness (the one picked after a long pause, else the start one), shown as a battery next to the clock */
  readiness: number | null;
  progress: { done: number; planned: number; ratio: number };
  onFinish: () => void;
  /** Set on a finished app workout: a Results button reopens its finish page */
  onResults?: () => void;
  /** Shows the ⋯ button; a finished workout has it too, for its bodyweight */
  showMenu: boolean;
  onMenu: () => void;
  /** Starts a rest by hand (see manualRest); the Rest button shows only while it is set and no rest runs */
  onRest?: () => void;
  /** A running guardrail fix after the clock: "easing in 60%" */
  note?: string | null;
  /** What comes next, on the rest panel while resting (nextLine) */
  upNext?: string | null;
  /** The rest coach mark's target (roadmap 9 ②): the countdown while it shows here */
  restRef?: HintRef;
};

/** The rest countdown on the routine's colour, for a sheet over the workout; nothing when not resting */
export const RestBanner = ({ color }: { color: string }) => {
  const { timer } = useRestTimer();
  if (!timer) return null;
  return (
    <View className="px-3 py-2 mb-3 rounded-[16px]" style={{ backgroundColor: color }}>
      <RestStrip compact color={color} />
    </View>
  );
};

/** The workout header in the preset colour; it scrolls away and the slim bar takes over. */
export const WorkoutHero = ({
  title,
  emoji,
  color,
  workout,
  active,
  paused = false,
  onResume,
  finishedAt,
  readiness,
  progress,
  onFinish,
  onResults,
  showMenu,
  onMenu,
  onRest,
  note,
  upNext,
  restRef,
}: HeroProps) => {
  const insets = useSafeAreaInsets();
  const clock = useClockText(workout);
  // While resting, the rest panel replaces the Rest button and the note; the clock stays
  const { timer } = useRestTimer();
  const resting = active && !!timer;
  return (
    // Glides to its new height when the rest panel comes and goes
    <Animated.View
      layout={LinearTransition.duration(250)}
      className="overflow-hidden rounded-b-[28px] px-5 pb-5"
      style={{ backgroundColor: color, paddingTop: insets.top + 8 }}
    >
      <HeroBackdrop />
      <View className="flex-row items-center gap-2">
        <HeroIconButton icon="chevron-left" label="Back" onPress={() => router.back()} />
        <View className="flex-1" />
        {showMenu && <HeroIconButton icon="more" label="More options" onPress={onMenu} />}
        {active && paused && (
          <RealButton
            size="pill"
            icon="play"
            title="Resume"
            // White on the hero, with the routine's colour as the text, like the calendar's Resume
            color="#FFFFFF"
            textColor={color}
            accessibilityLabel="Resume workout"
            onPress={onResume}
          />
        )}
        {active && !paused && (
          <RealButton
            size="pill"
            icon="check"
            // White with the routine's colour as the text, like Resume
            color="#FFFFFF"
            textColor={color}
            // Opens the finish page; the workout only ends when Finish is pressed there
            title="Finish"
            accessibilityLabel="Finish workout"
            onPress={onFinish}
          />
        )}
        {finishedAt && onResults && (
          <RealButton
            size="pill"
            icon="stats"
            // In Finish's spot and colours, once the workout is finished
            color="#FFFFFF"
            textColor={color}
            title="Results"
            accessibilityLabel="See workout results"
            onPress={onResults}
          />
        )}
      </View>
      <View className="mt-4">
        <PresetName
          title={title}
          emoji={emoji}
          emojiSize={30}
          className="text-[32px] leading-[38px] text-white"
          fontFamily="Rubik-ExtraBold"
          numberOfLines={2}
          accessibilityRole="header"
        />
      </View>
      {finishedAt && (
        <View
          className="flex-row items-center self-start gap-1.5 px-2.5 mt-2 h-8 rounded-[10px]"
          // The app's dark success green (as on the Finish button), not the bright one
          style={{ backgroundColor: "#14532d" }}
        >
          <Icon name="check-circle" size={18} color="#30D158" />
          <P className="text-[15px] text-white" fontFamily="Rubik-SemiBold">
            Finished · {format(new Date(finishedAt), "EEE d MMM, HH:mm")}
          </P>
        </View>
      )}
      <View className="flex-row items-center gap-3 mt-1.5">
        <P
          className="text-[17px] leading-8 text-white/90"
          fontFamily="Rubik-SemiBold"
          style={{ fontVariant: ["tabular-nums"] }}
          accessibilityLabel={`${active ? "Elapsed" : "Duration"} ${clock}`}
        >
          {clock}
        </P>
        {!resting && note ? (
          // Right after the clock: "12:03 · easing in 60%"
          <P className="-ml-2 text-[17px] leading-8 text-white/90" fontFamily="Rubik-Medium">
            · {note}
          </P>
        ) : null}
        {readiness != null && (
          // A dark backing so every battery colour reads on any preset colour
          <View
            className="justify-center px-3 h-8 rounded-full"
            style={{ backgroundColor: "rgba(0,0,0,0.25)" }}
          >
            <ReadinessBadge
              value={readiness}
              textClassName="text-[15px] text-white"
              fontFamily="Rubik-Medium"
            />
          </View>
        )}
        {!resting && onRest && (
          <>
            <View className="flex-1" />
            <BarPill
              title="Rest"
              label="Start rest"
              base={mix(color, BLACK, 0.22)}
              onPress={onRest}
            />
          </>
        )}
      </View>
      <View className="gap-1.5 mt-4">
        <ProgressBar ratio={progress.ratio} height={8} />
        <P className="text-[13px] text-white/80" fontFamily="Rubik-Medium">
          {progress.done} / {progress.planned} sets
        </P>
      </View>
      {active && (
        <View ref={restRef} collapsable={false}>
          <RestStrip color={color} upNext={upNext} />
        </View>
      )}
    </Animated.View>
  );
};

export const SLIM_BAR_HEIGHT = 56;
/** What the slim bar grows by while resting, for the workout time under the countdown */
const REST_EXTRA = 12;
/** And by this for the "Next: …" line under it */
const NEXT_EXTRA = 18;

// Past this many planned sets the ticks get too thin to read; a fill bar with "5/24" replaces them
const MAX_TICKS = 20;

/** One tick per planned set, filled white once done */
const SetTicks = ({ done, planned }: { done: number; planned: number }) => (
  <View className="flex-row gap-[3px]">
    {Array.from({ length: planned }, (_, i) => (
      <View
        key={i}
        className="flex-1 h-[5px] rounded-full"
        style={{ backgroundColor: i < done ? "#fff" : "rgba(0,0,0,0.25)" }}
      />
    ))}
  </View>
);

/**
 * The pinned bar shown once the hero has scrolled away: the preset colour with a few drifting
 * balls, the title, the workout clock, and a tick per planned set. During rest the countdown with +30 s and Skip
 * takes the title's place and a green bar drains under it.
 */
export const SlimBar = ({
  visible,
  title,
  emoji,
  color,
  workout,
  active,
  finished,
  done,
  planned,
  onRest,
  upNext,
  restRef,
}: {
  visible: boolean;
  title: string;
  emoji?: string | null;
  color: string;
  workout: ClockSource;
  active: boolean;
  finished: boolean;
  done: number;
  planned: number;
  /** Starts a rest by hand; a Rest button shows while it is set and no rest runs */
  onRest?: () => void;
  /** What comes next: a line under the countdown while resting (nextLine) */
  upNext?: string | null;
  /** The rest coach mark's target (roadmap 9 ②) while the bar is pinned */
  restRef?: HintRef;
}) => {
  const insets = useSafeAreaInsets();
  const clock = useClockText(workout);
  const reduceMotion = useReducedMotion();
  const { timer, secondsLeft } = useRestTimer();
  const resting = active && !!timer;
  const style = useAnimatedStyle(() => ({
    opacity: withTiming(visible ? 1 : 0, { duration: reduceMotion ? 0 : 160 }),
    transform: [{ translateY: withTiming(visible ? 0 : -8, { duration: reduceMotion ? 0 : 160 }) }],
  }));
  return (
    <Animated.View
      pointerEvents={visible ? "auto" : "none"}
      className="absolute top-0 left-0 right-0 overflow-hidden"
      style={[{ backgroundColor: color, paddingTop: insets.top }, style]}
    >
      <HeroBackdrop bubbles={3} />
      {/* Resting, the countdown has the workout time under it: the bar grows so it clears the bar below */}
      <View
        className="justify-center gap-1.5 px-4"
        style={{
          height: SLIM_BAR_HEIGHT + (resting ? REST_EXTRA + (upNext ? NEXT_EXTRA : 0) : 0),
        }}
      >
        <View className={`flex-row items-center gap-3 ${resting ? "h-[46px]" : "h-[34px]"}`}>
          {resting ? (
            <View ref={restRef} collapsable={false} className="flex-1">
              <RestStrip compact color={color} workoutClock={clock} />
            </View>
          ) : (
            <P
              className="flex-1 text-[17px] text-white"
              fontFamily="Rubik-SemiBold"
              numberOfLines={1}
            >
              {withEmoji(title, emoji)}
            </P>
          )}
          {!resting && onRest && (
            <BarPill title="Rest" label="Start rest" base={color} onPress={onRest} />
          )}
          {finished && (
            <View className="flex-row items-center gap-1">
              <Icon name="check-circle" size={18} color="#fff" />
              <P className="text-[15px] text-white" fontFamily="Rubik-SemiBold">
                Finished
              </P>
            </View>
          )}
          {!resting && !finished && planned > MAX_TICKS && (
            <P
              className="text-[15px] text-white/90"
              fontFamily="Rubik-Medium"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {done}/{planned}
            </P>
          )}
          {!resting && !finished && (
            <P
              className="text-[15px] text-white/90"
              fontFamily="Rubik-Medium"
              style={{ fontVariant: ["tabular-nums"] }}
              accessibilityLabel={`Elapsed ${clock}`}
            >
              {clock}
            </P>
          )}
        </View>
        {resting && upNext ? (
          <P
            className="text-[13px] leading-[16px] text-white"
            fontFamily="Rubik-SemiBold"
            numberOfLines={1}
          >
            {upNext}
          </P>
        ) : null}
        {/* While resting the line is the rest countdown (green), otherwise set progress (white) */}
        {resting ? (
          <ProgressBar
            key="rest"
            ratio={timer.totalSec ? secondsLeft / timer.totalSec : 0}
            height={5}
            linear
            rest
          />
        ) : planned > 0 && planned <= MAX_TICKS ? (
          <View accessible accessibilityLabel={`${done} of ${planned} sets done`}>
            <SetTicks done={Math.min(done, planned)} planned={planned} />
          </View>
        ) : (
          <ProgressBar key="sets" ratio={planned ? done / planned : 0} height={5} />
        )}
      </View>
    </Animated.View>
  );
};
