import * as Haptics from "expo-haptics";
import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { WELCOME_CARDS } from "../../onboarding/welcomeCards";
import { BadgeCard, RATIO } from "../badges/BadgeCard";

const FLIP_MS = 650;
/** When each card starts its turn: left, centre, right */
const DELAYS = [50, 200, 350];

/** One card turning in from edge-on, like a badge's FlipIn, at its own tilt and delay. */
const Dealt = ({
  delay,
  rotate,
  style,
  children,
}: {
  delay: number;
  rotate: number;
  style: object;
  children: React.ReactNode;
}) => {
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(reduceMotion ? 0 : 90);
  useEffect(() => {
    if (reduceMotion) return;
    turn.value = withDelay(
      delay,
      withTiming(0, { duration: FLIP_MS, easing: Easing.out(Easing.cubic) })
    );
  }, [delay, reduceMotion, turn]);
  const anim = useAnimatedStyle(() => ({
    // Edge-on it would show as a sliver before its turn starts
    opacity: turn.value > 89 ? 0 : 1,
    transform: [{ perspective: 800 }, { rotateZ: `${rotate}deg` }, { rotateY: `${turn.value}deg` }],
  }));
  return <Animated.View style={[{ position: "absolute" }, style, anim]}>{children}</Animated.View>;
};

/**
 * Welcome's hero: three achievement cards dealt in a fan, the Elite one in the middle with its
 * edge light. One Success haptic as the middle card turns, as a badge's flip has.
 */
export const WelcomeCards = ({ width }: { width: number }) => {
  const centre = Math.min(width * 0.5, 230);
  const side = Math.round(centre * 0.82);
  const centreHeight = Math.round(centre * RATIO);
  const sideTop = Math.round(centre * 0.18);
  // The side cards tuck under the middle one by about a third of their width
  const offset = centre / 2 + side * 0.62;
  useEffect(() => {
    const id = setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, DELAYS[1]);
    return () => clearTimeout(id);
  }, []);
  const [left, middle, right] = WELCOME_CARDS;
  return (
    <View
      style={{ height: centreHeight + 24 }}
      accessible
      accessibilityLabel="Achievement cards you can earn"
    >
      <Dealt delay={DELAYS[0]} rotate={-12} style={{ top: sideTop, left: width / 2 - offset }}>
        <BadgeCard state={left} size="grid" width={side} />
      </Dealt>
      <Dealt
        delay={DELAYS[2]}
        rotate={12}
        style={{ top: sideTop, left: width / 2 + offset - side }}
      >
        <BadgeCard state={right} size="grid" width={side} />
      </Dealt>
      <Dealt delay={DELAYS[1]} rotate={0} style={{ top: 0, left: (width - centre) / 2, zIndex: 2 }}>
        <BadgeCard state={middle} size="large" width={centre} material="Gold" />
      </Dealt>
    </View>
  );
};
