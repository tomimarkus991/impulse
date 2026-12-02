import Ionicons from "@expo/vector-icons/Ionicons";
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
import { clearRestTimer, extendRestTimer } from "../../workout/restTimerStore";
import { useRestTimer } from "../../workout/useRestTimer";
import { P } from "../P";
import { HeroBackdrop, HeroIconButton } from "../presets/PresetHero";
import { RealButton } from "../ui/RealButton";

/** Elapsed time since `startedAt`, ticking each second until `finishedAt` is set. */
export const useWorkoutClock = (startedAt: string, finishedAt: string | null) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (finishedAt) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [finishedAt]);
  const end = finishedAt ? Date.parse(finishedAt) : now;
  return formatClock(end - Date.parse(startedAt));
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

/** A translucent pill button for the preset-coloured bars. */
const BarPill = ({
  title,
  label,
  onPress,
}: {
  title: string;
  label?: string;
  onPress: () => void;
}) => {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={4}
    >
      <View
        className="items-center justify-center px-3 h-8 rounded-[10px]"
        style={{
          backgroundColor: `rgba(255,255,255,${pressed ? 0.32 : 0.2})`,
          borderBottomWidth: pressed ? 1 : 3,
          borderBottomColor: "rgba(0,0,0,0.25)",
          transform: [{ translateY: pressed ? 2 : 0 }],
        }}
      >
        <P className="text-[14px] text-white" fontFamily="Rubik-SemiBold">
          {title}
        </P>
      </View>
    </Pressable>
  );
};

const restLabel = (secondsLeft: number) => `Rest ${formatClock(secondsLeft * 1000)} left`;

/**
 * The rest countdown with +30 s and Skip; nothing when no timer runs. In the hero it is the
 * biggest thing on screen: a large countdown, what's next, and a bar that drains.
 */
const RestStrip = ({ compact }: { compact?: boolean }) => {
  const { timer, secondsLeft } = useRestTimer();
  if (!timer) return null;
  const left = formatClock(secondsLeft * 1000);
  const buttons = (
    <>
      <BarPill title="+30 s" label="Add 30 seconds" onPress={() => extendRestTimer(30)} />
      <BarPill title="Skip" label="Skip rest" onPress={() => clearRestTimer()} />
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
        <Ionicons name="hourglass-outline" size={18} color="#fff" />
        <P
          className="flex-1 text-[26px] leading-[30px] text-white"
          fontFamily="Rubik-ExtraBold"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {left}
        </P>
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
        <Ionicons name="hourglass-outline" size={16} color="#fff" />
        <P className="text-[13px] uppercase tracking-wider text-white" fontFamily="Rubik-Bold">
          Rest
        </P>
        {timer.body ? (
          <P className="flex-1 text-[15px] text-right text-white/80" numberOfLines={1}>
            {timer.body}
          </P>
        ) : null}
      </View>
      <View className="flex-row items-center gap-2">
        <P
          className="flex-1 text-[56px] leading-[62px] text-white"
          fontFamily="Rubik-ExtraBold"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {left}
        </P>
        {buttons}
      </View>
      <ProgressBar ratio={ratio} height={6} linear rest />
    </Animated.View>
  );
};

type HeroProps = {
  title: string;
  color: string;
  clock: string;
  active: boolean;
  /** Set once the workout is finished: shows a green "Finished" label with when */
  finishedAt: string | null;
  bodyweightKg: number | null;
  progress: { done: number; planned: number; ratio: number };
  onFinish: () => void;
  onMenu: () => void;
  onBodyweight: () => void;
};

/** The workout header in the preset colour; it scrolls away and the slim bar takes over. */
export const WorkoutHero = ({
  title,
  color,
  clock,
  active,
  finishedAt,
  bodyweightKg,
  progress,
  onFinish,
  onMenu,
  onBodyweight,
}: HeroProps) => {
  const insets = useSafeAreaInsets();
  // While resting, the rest countdown replaces the workout clock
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
        <HeroIconButton icon="chevron-back" label="Back" onPress={() => router.back()} />
        <View className="flex-1" />
        {active && (
          <HeroIconButton icon="ellipsis-horizontal" label="More options" onPress={onMenu} />
        )}
        {active && (
          <RealButton
            variant="success"
            size="pill"
            icon="checkmark"
            title="End workout"
            onPress={onFinish}
          />
        )}
      </View>
      <P
        className="mt-4 text-[32px] leading-[38px] text-white"
        fontFamily="Rubik-ExtraBold"
        numberOfLines={2}
        accessibilityRole="header"
      >
        {title}
      </P>
      {finishedAt && (
        <View
          className="flex-row items-center self-start gap-1.5 px-2.5 mt-2 h-8 rounded-[10px]"
          style={{ backgroundColor: "#30D158" }}
        >
          <Ionicons name="checkmark-circle" size={18} color="#0b2e19" />
          <P className="text-[15px] text-[#0b2e19]" fontFamily="Rubik-SemiBold">
            Finished · {format(new Date(finishedAt), "EEE d MMM, HH:mm")}
          </P>
        </View>
      )}
      <View className="flex-row items-center gap-3 mt-1.5">
        {!resting && (
          <P
            className="text-[17px] text-white/90"
            fontFamily="Rubik-SemiBold"
            style={{ fontVariant: ["tabular-nums"] }}
            accessibilityLabel={`${active ? "Elapsed" : "Duration"} ${clock}`}
          >
            {clock}
          </P>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Bodyweight ${bodyweightKg ?? "unknown"} kg, edit`}
          onPress={onBodyweight}
          hitSlop={6}
        >
          <View
            className="flex-row items-center gap-1.5 px-3 h-8 rounded-full"
            style={{ backgroundColor: "rgba(255,255,255,0.2)" }}
          >
            <P className="text-[15px] text-white" fontFamily="Rubik-Medium">
              {bodyweightKg != null ? `${bodyweightKg} kg` : "— kg"}
            </P>
            <Ionicons name="pencil" size={13} color="#fff" />
          </View>
        </Pressable>
      </View>
      <View className="gap-1.5 mt-4">
        <ProgressBar ratio={progress.ratio} height={8} />
        <P className="text-[13px] text-white/80" fontFamily="Rubik-Medium">
          {progress.done} / {progress.planned} sets
        </P>
      </View>
      {active && <RestStrip />}
    </Animated.View>
  );
};

export const SLIM_BAR_HEIGHT = 56;

/** The pinned bar shown once the hero has scrolled away: colour, clock, progress, Finish, rest. */
export const SlimBar = ({
  visible,
  title,
  color,
  clock,
  active,
  finished,
  ratio,
  onFinish,
}: {
  visible: boolean;
  title: string;
  color: string;
  clock: string;
  active: boolean;
  finished: boolean;
  ratio: number;
  onFinish: () => void;
}) => {
  const insets = useSafeAreaInsets();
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
      <View className="flex-row items-center gap-3 px-4" style={{ height: SLIM_BAR_HEIGHT }}>
        {active && timer ? (
          <View className="flex-1">
            <RestStrip compact />
          </View>
        ) : (
          <P
            className="flex-1 text-[17px] text-white"
            fontFamily="Rubik-SemiBold"
            numberOfLines={1}
          >
            {title}
          </P>
        )}
        {finished && (
          <View className="flex-row items-center gap-1">
            <Ionicons name="checkmark-circle" size={18} color="#fff" />
            <P className="text-[15px] text-white" fontFamily="Rubik-SemiBold">
              Finished
            </P>
          </View>
        )}
        {!(active && timer) && !finished && (
          <P
            className="text-[15px] text-white/90"
            fontFamily="Rubik-Medium"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {clock}
          </P>
        )}
        {active && (
          <RealButton
            variant="success"
            size="pillSm"
            icon="checkmark"
            accessibilityLabel="End workout"
            onPress={onFinish}
          />
        )}
      </View>
      {/* While resting the line is the rest countdown (green), otherwise set progress (white) */}
      {resting ? (
        <ProgressBar
          key="rest"
          ratio={timer.totalSec ? secondsLeft / timer.totalSec : 0}
          height={4}
          linear
          rest
        />
      ) : (
        <ProgressBar key="sets" ratio={ratio} height={3} />
      )}
    </Animated.View>
  );
};
