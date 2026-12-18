import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LEVEL_NAME } from "../../achievements/levels";
import type { BadgeState } from "../../achievements/types";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { BadgeCard } from "../badges/BadgeCard";
import { FlipIn } from "../badges/FlipIn";
import { CardBack } from "../badges/card/CardBack";

export type CardMomentKind = "card" | "flip" | "reveal";

const RATIO = 1434 / 1024;
const FADE = FadeIn.duration(280).easing(Easing.out(Easing.cubic));

/**
 * The Elite reveal: the card face down; the first tap turns it over (700 ms, the faces swap at
 * 90°) with one Success haptic. Reduced motion swaps the faces at once and keeps the haptic.
 * Both faces are stacked and swapped by opacity, not `backfaceVisibility`: Android ignores that
 * on rotated parents and a Skia canvas never hides its back.
 */
const Reveal = ({
  state,
  width,
  flipped,
  onFlip,
}: {
  state: BadgeState;
  width: number;
  flipped: boolean;
  onFlip: () => void;
}) => {
  const reduceMotion = useReducedMotion();
  const height = Math.round(width * RATIO);
  const turn = useSharedValue(0);
  const backStyle = useAnimatedStyle(() => ({
    opacity: turn.value < 90 ? 1 : 0,
    transform: [{ perspective: 800 }, { rotateY: `${turn.value}deg` }],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    opacity: turn.value < 90 ? 0 : 1,
    transform: [{ perspective: 800 }, { rotateY: `${turn.value - 180}deg` }],
  }));
  const flip = () => {
    if (flipped) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    turn.value = reduceMotion
      ? 180
      : withTiming(180, { duration: 700, easing: Easing.out(Easing.cubic) });
    onFlip();
  };
  return (
    <Pressable
      onPress={flip}
      disabled={flipped}
      accessibilityRole="button"
      accessibilityLabel={flipped ? state.badge.name : "Tap to flip the card"}
      style={{ width, height }}
    >
      <Animated.View style={[StyleSheet.absoluteFill, backStyle]} pointerEvents="none">
        <CardBack level={state.badge.level} width={width} />
      </Animated.View>
      {/* Mounted on the tap, so its motion clock starts with the turn */}
      {flipped && (
        <Animated.View style={[StyleSheet.absoluteFill, frontStyle]} pointerEvents="none">
          <BadgeCard state={state} size="large" width={width} />
        </Animated.View>
      )}
    </Pressable>
  );
};

/**
 * A badge's full-screen moment (plan 3): `card` shows it face up and live, `flip` turns it in
 * once (`FlipIn`), `reveal` is the Elite tap-to-flip. Not a `Modal`: callers place it inside
 * their own and close it on Android back through that Modal's `onRequestClose`.
 */
export const CardMoment = ({
  state,
  moment,
  onDone,
}: {
  state: BadgeState;
  moment: CardMomentKind;
  onDone: () => void;
}) => {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const width = Math.min(screenWidth * 0.62, 260);
  const [flipped, setFlipped] = useState(moment !== "reveal");
  return (
    <Animated.View
      entering={FADE}
      style={[StyleSheet.absoluteFill, { backgroundColor: "#0b0b0b" }]}
    >
      <View className="flex-1 items-center justify-center px-6">
        {moment === "reveal" ? (
          <Reveal state={state} width={width} flipped={flipped} onFlip={() => setFlipped(true)} />
        ) : (
          <FlipIn flip={moment === "flip"}>
            <BadgeCard state={state} size="large" width={width} />
          </FlipIn>
        )}
        {flipped ? (
          <Animated.View entering={FADE} className="items-center mt-5">
            <P
              className="text-center"
              fontFamily="Rubik-ExtraBold"
              numberOfLines={2}
              style={{ fontSize: 24, color: "#FFFFFF" }}
            >
              {state.badge.name}
            </P>
            <P
              className="text-[13px] uppercase mt-1"
              style={{ letterSpacing: 0.8, color: "#8e8e93" }}
            >
              {`Unlocked · ${LEVEL_NAME[state.badge.level]}`}
            </P>
          </Animated.View>
        ) : (
          <P className="mt-5" style={{ fontSize: 15, color: "rgba(255,255,255,0.5)" }}>
            Tap to flip
          </P>
        )}
      </View>
      {flipped && (
        <Animated.View
          entering={FADE}
          className="px-6"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <RealButton variant="success" title="Continue" onPress={onDone} />
        </Animated.View>
      )}
    </Animated.View>
  );
};
