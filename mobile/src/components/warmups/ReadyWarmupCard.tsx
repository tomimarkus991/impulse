import React from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import type { ReadyWarmup } from "../../workout/readyWarmups";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";

export const WARMUP_ORANGE = "#FF9F0A";

/**
 * "Legs warm-up · 7 min · 9 drills" in a Warm-up section, with what it loosens and for which
 * exercises. Add puts its missing drills in; See drills opens the sheet; ✕ hides it here. A
 * workout's empty Warm-up passes its own `heading` and `text`, and Today only (`onToday`) beside
 * an Add that also saves to the routine.
 */
export const ReadyWarmupCard = ({
  warmup,
  forText,
  minutes,
  drills,
  addTitle,
  heading,
  text,
  onAdd,
  onToday,
  onSee,
  onHide,
}: {
  warmup: ReadyWarmup;
  /** In place of the warm-up's title, e.g. "No warm-up yet" */
  heading?: string;
  /** In place of what it loosens and for which exercises */
  text?: string;
  /** "Today only": adds the drills to this workout, not to the routine */
  onToday?: () => void;
  /** The routine's exercises it is for, e.g. "Elevated pistol squat and Donkey Calf Raises" */
  forText: string;
  minutes: number;
  /** How many drills Add puts in */
  drills: number;
  /** "Add all" in a routine, "Add to today" in a workout */
  addTitle: string;
  onAdd: () => void;
  onSee: () => void;
  onHide: () => void;
}) => (
  <Animated.View
    entering={FadeIn.duration(280).easing(Easing.out(Easing.cubic))}
    exiting={FadeOut.duration(150)}
    className="gap-2 rounded-2xl p-3"
    style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(255,159,10,0.55)" }}
  >
    <View className="flex-row items-center gap-2">
      <Icon name="flame" size={16} color={WARMUP_ORANGE} />
      <P className="flex-1 text-[15px] text-[#a1a1a6]" numberOfLines={1}>
        <P className="text-[15px] text-white" fontFamily="Rubik-SemiBold">
          {heading ?? warmup.title}
        </P>
        {` · ${minutes} min · ${drills} ${drills === 1 ? "drill" : "drills"}`}
      </P>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Don't suggest the ${warmup.title} here`}
        onPress={onHide}
        hitSlop={8}
        className="items-center justify-center size-8"
      >
        <Icon name="close" size={18} color="#6b6b6e" />
      </Pressable>
    </View>
    <P className="text-[14px] text-[#a1a1a6]">
      {text ?? (forText ? `${warmup.focus} for ${forText}.` : `${warmup.focus}.`)}
    </P>
    <View className="flex-row gap-2 pt-1">
      <RealButton
        size="pillSm"
        icon="add"
        title={addTitle}
        color={WARMUP_ORANGE}
        accessibilityLabel={`${addTitle}: ${warmup.title}`}
        onPress={onAdd}
      />
      {onToday && (
        <RealButton size="pillSm" variant="neutral" title="Today only" onPress={onToday} />
      )}
      <RealButton size="pillSm" variant="neutral" title="See drills" onPress={onSee} />
    </View>
  </Animated.View>
);

/**
 * "Nothing for shoulders yet · 2 drills  + Add": a Warm-up of the user's own that misses a joint
 * the work loads (warmupCoverage). Tapping the line shows the drills; ✕ hides it here.
 */
export const WarmupGapLine = ({
  line,
  drills,
  onAdd,
  onSee,
  onHide,
}: {
  line: string;
  drills: number;
  onAdd: () => void;
  onSee: () => void;
  onHide: () => void;
}) => (
  <Animated.View
    entering={FadeIn.duration(280).easing(Easing.out(Easing.cubic))}
    exiting={FadeOut.duration(150)}
    className="flex-row items-center gap-2 rounded-xl py-1 pl-3 pr-1"
    style={{ backgroundColor: "rgba(255,159,10,0.1)" }}
  >
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${line}: see the drills`}
      onPress={onSee}
      className="flex-1 flex-row items-center gap-2 py-1.5 active:opacity-70"
    >
      <Icon name="flame" size={15} color={WARMUP_ORANGE} />
      <P className="flex-1 text-[14px]" style={{ color: WARMUP_ORANGE }} numberOfLines={1}>
        {`${line} · ${drills} ${drills === 1 ? "drill" : "drills"}`}
      </P>
    </Pressable>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add the drills"
      onPress={onAdd}
      hitSlop={6}
      className="px-1.5 py-1.5 active:opacity-70"
    >
      <P className="text-[14px]" fontFamily="Rubik-SemiBold" style={{ color: WARMUP_ORANGE }}>
        + Add
      </P>
    </Pressable>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Don't suggest warm-up drills here"
      onPress={onHide}
      hitSlop={6}
      className="items-center justify-center size-8"
    >
      <Icon name="close" size={16} color="#6b6b6e" />
    </Pressable>
  </Animated.View>
);

/**
 * "✓ Pull warm-up is in · Add another": takes the card's place once a ready warm-up is in the
 * Warm-up section, so its missing drills aren't offered again. Add another opens the sheet.
 */
export const ReadyWarmupInRow = ({
  line,
  onAddAnother,
}: {
  line: string;
  onAddAnother: () => void;
}) => (
  <Animated.View
    entering={FadeIn.duration(280).easing(Easing.out(Easing.cubic))}
    exiting={FadeOut.duration(150)}
    className="flex-row items-center gap-2 rounded-xl px-3 py-2.5"
    style={{ backgroundColor: "rgba(255,159,10,0.1)" }}
  >
    <Icon name="check" size={15} color={WARMUP_ORANGE} />
    <P className="flex-1 text-[14px]" style={{ color: WARMUP_ORANGE }} numberOfLines={1}>
      {line}
    </P>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add another ready warm-up"
      onPress={onAddAnother}
      hitSlop={8}
      className="active:opacity-70"
    >
      <P className="text-[14px]" fontFamily="Rubik-SemiBold" style={{ color: WARMUP_ORANGE }}>
        Add another
      </P>
    </Pressable>
  </Animated.View>
);
