import React, { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { AskSheet } from "../ui/AskSheet";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { WARMUP_ORANGE } from "../warmups/ReadyWarmupCard";
import { clockText, sideText } from "./text";
import type { WarmupTimerProps } from "./WarmupPlayer";

/**
 * The paused warm-up timer, pinned over the workout list: the step's picture, name, "Left side ·
 * 3 of 8", the frozen clock and ✕, then −5 s, Resume (▶), +5 s and Skip. ✕ is the only way to stop
 * the timer (the player only pauses) and asks first. When the saved step is gone it shows
 * "<Section> · paused" and Resume finds the next step.
 */
export const WarmupBar = ({
  title,
  exerciseOf,
  phase,
  step,
  next,
  position,
  total,
  left,
  part,
  resume,
  adjust,
  skip,
  stop,
}: WarmupTimerProps) => {
  const inBreak = phase === "break";
  // In a break `step` is the one the break leads to
  const shown = step;
  const exercise = shown ? exerciseOf(shown.exerciseId) : undefined;
  const side = shown && !inBreak ? sideText(shown, part?.part) : null;
  const sub = [inBreak ? "Break" : null, side, `${position} of ${total}`]
    .filter(Boolean)
    .join(" · ");
  const [askStop, setAskStop] = useState(false);
  const confirmStop = () => setAskStop(true);
  const close = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Stop timer"
      accessibilityHint="Asks first"
      onPress={confirmStop}
      hitSlop={8}
      className="items-center justify-center active:opacity-60"
      style={{ width: 32, height: 32 }}
    >
      <Icon name="close" size={20} color="#a1a1a6" />
    </Pressable>
  );

  return (
    <Animated.View
      entering={FadeIn.duration(220).easing(Easing.out(Easing.cubic))}
      exiting={FadeOut.duration(150)}
      className="gap-3 rounded-2xl bg-[#1c1c1e] px-3 py-3"
      style={{
        shadowColor: "#000",
        shadowOpacity: 0.45,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
      }}
    >
      {shown ? (
        <View className="flex-row items-center gap-3">
          <View className="overflow-hidden rounded-xl" style={{ width: 44, height: 44 }}>
            {exercise && <Picture exercise={exercise} shape="square" />}
          </View>
          <View className="flex-1">
            <P className="text-[16px] text-white" fontFamily="Rubik-SemiBold" numberOfLines={1}>
              {exercise?.name ?? title}
            </P>
            <P className="text-[13px] text-[#a1a1a6]" numberOfLines={1}>
              {sub}
            </P>
          </View>
          <P
            className="text-[24px] text-white"
            fontFamily="Rubik-ExtraBold"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {clockText(part?.left ?? left)}
          </P>
          {close}
        </View>
      ) : (
        <View className="flex-row items-center gap-3">
          <P className="flex-1 text-[16px] text-white" fontFamily="Rubik-SemiBold">
            {`${title} · paused`}
          </P>
          {close}
        </View>
      )}
      <View className="flex-row items-center gap-2">
        {/* − / + hide in a break, as on the player; Resume takes their room */}
        {/* No step shown (it's gone): only Resume, which finds the next one */}
        {!inBreak && step && (
          <RealButton
            variant="neutral"
            size="pillSm"
            icon="remove"
            title="5 s"
            accessibilityLabel="5 seconds less"
            onPress={() => adjust(-5)}
          />
        )}
        <RealButton
          className="flex-1"
          size="pillSm"
          color={WARMUP_ORANGE}
          accessibilityLabel="Resume"
          onPress={resume}
        >
          {/* As a child, not `icon`: an icon-only RealButton is a fixed square and wouldn't stretch */}
          <Icon name="play" size={18} color="#fff" />
        </RealButton>
        {!inBreak && step && (
          <RealButton
            variant="neutral"
            size="pillSm"
            icon="add"
            title="5 s"
            accessibilityLabel="5 seconds more"
            onPress={() => adjust(5)}
          />
        )}
        {step && (
          <RealButton
            variant="neutral"
            size="pillSm"
            icon="skip"
            accessibilityLabel="Skip"
            onPress={skip}
          />
        )}
      </View>
      {askStop && (
        <AskSheet
          title={`Stop the ${title.toLowerCase()} timer?`}
          body="Sets you've done stay logged."
          onCancel={() => setAskStop(false)}
        >
          <RealButton
            variant="danger"
            icon="stop"
            title="Stop timer"
            onPress={() => {
              setAskStop(false);
              stop();
            }}
          />
          <RealButton variant="neutral" title="Cancel" onPress={() => setAskStop(false)} />
        </AskSheet>
      )}
    </Animated.View>
  );
};
