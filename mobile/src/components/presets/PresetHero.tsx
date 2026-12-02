import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import React, { useEffect } from "react";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Pressable, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { P } from "../P";

// Thin bands of rising black fake a vertical gradient without a native gradient module
const SHADE_BANDS = 24;
const SHADE_MAX = 0.22;

// Translucent white circles bleeding off the right edge (service-permission-admin modal header).
// Each drifts slowly on its own loop (design-library FloatingShapes); reduced motion keeps them still.
type Bubble = { r: number; opacity: number; place: ViewStyle; dx: number; dy: number; ms: number };
const BUBBLES: Bubble[] = [
  { r: 90, opacity: 0.16, place: { right: -110, top: -120 }, dx: -14, dy: 12, ms: 9000 },
  { r: 46, opacity: 0.12, place: { right: 104, bottom: -63 }, dx: 12, dy: -10, ms: 7000 },
  { r: 28, opacity: 0.1, place: { right: 30, bottom: -20 }, dx: -10, dy: -8, ms: 8000 },
  { r: 18, opacity: 0.14, place: { right: 150, top: 30 }, dx: 10, dy: 8, ms: 6500 },
  {
    r: 9,
    opacity: 0.22,
    place: { right: 201, top: "22%", marginTop: -9 },
    dx: -12,
    dy: 10,
    ms: 5000,
  },
  { r: 7, opacity: 0.18, place: { right: 95, top: "55%" }, dx: 8, dy: -12, ms: 5500 },
  {
    r: 5,
    opacity: 0.14,
    place: { right: 255, top: "70%", marginTop: -5 },
    dx: 10,
    dy: -6,
    ms: 6000,
  },
  { r: 4, opacity: 0.2, place: { right: 300, top: "35%" }, dx: -6, dy: 8, ms: 4500 },
];

/** A repeatable 0..1 value from a seed, so one event always gets the same layout */
const seeded = (seed: number, i: number) => {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const FloatingBubble = ({
  r,
  opacity,
  place,
  dx,
  dy,
  ms,
  shiftX = 0,
  shiftY = 0,
  phase = 0,
  still = false,
}: Bubble & { shiftX?: number; shiftY?: number; phase?: number; still?: boolean }) => {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(phase);
  useEffect(() => {
    if (reduceMotion || still) return;
    // Carry on from where it stands (`phase` at first), finish that leg, then loop back and forth
    const from = t.value;
    t.value = withSequence(
      withTiming(1, { duration: ms * (1 - from), easing: Easing.out(Easing.sin) }),
      withRepeat(withTiming(0, { duration: ms, easing: Easing.inOut(Easing.sin) }), -1, true)
    );
    return () => cancelAnimation(t);
  }, [reduceMotion, still, ms, t]);
  const drift = useAnimatedStyle(() => ({
    transform: [{ translateX: shiftX + t.value * dx }, { translateY: shiftY + t.value * dy }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          width: r * 2,
          height: r * 2,
          borderRadius: r,
          backgroundColor: `rgba(255,255,255,${opacity})`,
          ...place,
        },
        drift,
      ]}
    />
  );
};

const HeroIconButton = ({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    hitSlop={6}
    className="items-center justify-center rounded-full size-11"
    style={({ pressed }) => ({
      backgroundColor: `rgba(255,255,255,${pressed ? 0.3 : 0.18})`,
      transform: [{ scale: pressed ? 0.92 : 1 }],
    })}
  >
    <Ionicons name={icon} size={22} color="#FFFFFF" />
  </Pressable>
);

/**
 * The shading and drifting bubbles behind a preset-coloured header. Render it as the first child
 * of a coloured, overflow-hidden view; the preset page and the event sheet share it.
 * A `seed` (the week cards pass the event id) moves each bubble and starts it at a different
 * point of its drift, so cards next to each other don't look the same.
 */
export const HeroBackdrop = ({
  seed,
  bands = SHADE_BANDS,
  bubbles = BUBBLES.length,
  still = false,
}: {
  seed?: number;
  bands?: number;
  /** How many bubbles to draw, largest first */
  bubbles?: number;
  /** Holds the bubbles in place (week cards off screen don't run their animations) */
  still?: boolean;
}) => (
  <>
    <View pointerEvents="none" className="absolute inset-0">
      {Array.from({ length: bands }, (_, i) => (
        <View
          key={i}
          className="flex-1"
          style={{
            backgroundColor: `rgba(0,0,0,${((i + 1) / bands) * SHADE_MAX})`,
          }}
        />
      ))}
    </View>
    {BUBBLES.slice(0, bubbles).map((b, i) =>
      seed == null ? (
        <FloatingBubble key={i} {...b} still={still} />
      ) : (
        <FloatingBubble
          key={i}
          {...b}
          shiftX={(seeded(seed, i) - 0.5) * 160}
          shiftY={(seeded(seed, i + 8) - 0.5) * 40}
          phase={seeded(seed, i + 16)}
          still={still}
        />
      )
    )}
  </>
);

/** The preset page header: a block in the preset's colour that runs under the status bar. */
export const PresetHero = ({
  title,
  subtitle,
  color,
  onMenu,
}: {
  title: string;
  subtitle: string;
  color: string;
  onMenu?: () => void;
}) => {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="overflow-hidden rounded-b-[28px] px-5 pb-6"
      style={{ backgroundColor: color, paddingTop: insets.top + 8 }}
    >
      <HeroBackdrop />

      <View className="flex-row items-center justify-between">
        <HeroIconButton icon="chevron-back" label="Back" onPress={() => router.back()} />
        {onMenu && (
          <HeroIconButton icon="ellipsis-horizontal" label="More options" onPress={onMenu} />
        )}
      </View>
      <P
        className="mt-5 text-[34px] leading-[40px] text-white"
        fontFamily="Rubik-ExtraBold"
        numberOfLines={2}
        accessibilityRole="header"
      >
        {title}
      </P>
      <P className="mt-0.5 text-[15px] text-white/75" fontFamily="Rubik-Medium">
        {subtitle}
      </P>
    </View>
  );
};
