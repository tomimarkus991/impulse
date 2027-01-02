import { Icon, type IconName } from "../ui/Icon";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, View, type ViewStyle } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { P } from "../P";
import { PresetName } from "./PresetEmoji";

// Darkens toward the bottom. A real gradient: the old stack of thin bands showed lines at the joins
const SHADE = "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.22) 100%)";

// Translucent white circles bleeding off the right edge (service-permission-admin modal header).
// They stand still: a week full of cards ran dozens of endless animations and slowed the UI.
type Bubble = { r: number; opacity: number; place: ViewStyle };
const BUBBLES: Bubble[] = [
  { r: 90, opacity: 0.16, place: { right: -110, top: -120 } },
  { r: 46, opacity: 0.12, place: { right: 104, bottom: -63 } },
  { r: 28, opacity: 0.1, place: { right: 30, bottom: -20 } },
  { r: 18, opacity: 0.14, place: { right: 150, top: 30 } },
  { r: 9, opacity: 0.22, place: { right: 201, top: "22%", marginTop: -9 } },
  { r: 7, opacity: 0.18, place: { right: 95, top: "55%" } },
  { r: 5, opacity: 0.14, place: { right: 255, top: "70%", marginTop: -5 } },
  { r: 4, opacity: 0.2, place: { right: 300, top: "35%" } },
];

/** A repeatable 0..1 value from a seed, so one event always gets the same layout */
const seeded = (seed: number, i: number) => {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export const HeroIconButton = ({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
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
    <Icon name={icon} size={22} color="#FFFFFF" />
  </Pressable>
);

/**
 * The shading and bubbles behind a preset-coloured header. Render it as the first child of a
 * coloured, overflow-hidden view; the preset page and the event sheet share it.
 * A `seed` (the week cards pass the event id) moves each bubble, so cards next to each other don't
 * look the same and a card keeps its layout; without one, each mount picks a random layout.
 */
export const HeroBackdrop = ({
  seed,
  bubbles = BUBBLES.length,
}: {
  seed?: number;
  /** How many bubbles to draw, largest first */
  bubbles?: number;
}) => {
  const [randomSeed] = useState(() => Math.random() * 1000);
  const s = seed ?? randomSeed;
  return (
    <>
      <View
        pointerEvents="none"
        className="absolute inset-0"
        style={{ experimental_backgroundImage: SHADE }}
      />
      {BUBBLES.slice(0, bubbles).map(({ r, opacity, place }, i) => (
        <View
          key={i}
          pointerEvents="none"
          style={{
            position: "absolute",
            width: r * 2,
            height: r * 2,
            borderRadius: r,
            backgroundColor: `rgba(255,255,255,${opacity})`,
            ...place,
            transform: [
              { translateX: (seeded(s, i) - 0.5) * 160 },
              { translateY: (seeded(s, i + 8) - 0.5) * 40 },
            ],
          }}
        />
      ))}
    </>
  );
};

/** The slim bar's height under the status bar: the back and ⋯ buttons with padding. */
export const HERO_BAR = 60;

/**
 * How far the preset hero has collapsed as the page scrolls: `progress` 0 (big title) to 1 (slim
 * bar) over the scroll that takes the hero from `expanded` to `collapsed` tall, and its `height`.
 * Reduced motion snaps between the two halfway instead of sliding.
 */
export const useHeroCollapse = (
  scrollY: SharedValue<number>,
  expanded: number,
  collapsed: number,
  reduceMotion: boolean
) => {
  const distance = Math.max(1, expanded - collapsed);
  const progress = useDerivedValue(() => {
    const p = Math.min(1, Math.max(0, scrollY.value / distance));
    return reduceMotion ? (p >= 0.5 ? 1 : 0) : p;
  });
  const height = useDerivedValue(() =>
    expanded ? expanded - progress.value * distance : collapsed
  );
  return { progress, height };
};

/**
 * The preset page header: a block in the preset's colour that runs under the status bar and sits
 * over the top of the page's list. As the list scrolls it collapses (see useHeroCollapse) into a
 * slim bar with the title beside the back button. `onMeasure` reports its full height, which the
 * list leaves free at its top.
 */
export const PresetHero = ({
  title,
  emoji,
  subtitle,
  color,
  onMenu,
  collapse,
  expanded,
  onMeasure,
}: {
  title: string;
  emoji: string | null;
  subtitle: string;
  color: string;
  onMenu?: () => void;
  collapse: ReturnType<typeof useHeroCollapse>;
  /** The full height once measured; 0 lets it size itself */
  expanded: number;
  onMeasure: (height: number) => void;
}) => {
  const insets = useSafeAreaInsets();
  const { progress, height } = collapse;
  const box = useAnimatedStyle(() => (expanded ? { height: height.value } : {}));
  const slim = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.6, 1], [0, 1], Extrapolation.CLAMP),
  }));
  const big = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6], [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(progress.value, [0, 1], [1, 0.6], Extrapolation.CLAMP) }],
  }));
  return (
    <Animated.View
      className="absolute top-0 left-0 right-0 overflow-hidden rounded-b-[28px]"
      style={[{ backgroundColor: color, zIndex: 10 }, box]}
    >
      <HeroBackdrop />
      {/* Its natural height, whatever the collapse */}
      <View
        className="px-5 pb-6"
        style={{ paddingTop: insets.top + 8 }}
        onLayout={e => onMeasure(e.nativeEvent.layout.height)}
      >
        <View className="flex-row items-center gap-3">
          <HeroIconButton icon="chevron-left" label="Back" onPress={() => router.back()} />
          <Animated.View className="flex-1" style={slim} importantForAccessibility="no">
            <PresetName
              title={title}
              emoji={emoji}
              inline
              className="text-[17px] text-white"
              fontFamily="Rubik-Bold"
              numberOfLines={1}
              accessibilityElementsHidden
            />
          </Animated.View>
          {onMenu && <HeroIconButton icon="more" label="More options" onPress={onMenu} />}
        </View>
        <Animated.View style={[{ transformOrigin: "left top" }, big]}>
          <View className="mt-5">
            <PresetName
              title={title}
              emoji={emoji}
              emojiSize={30}
              className="text-[34px] leading-[40px] text-white"
              fontFamily="Rubik-ExtraBold"
              numberOfLines={2}
              accessibilityRole="header"
            />
          </View>
          <P className="mt-0.5 text-[15px] text-white/75" fontFamily="Rubik-Medium">
            {subtitle}
          </P>
        </Animated.View>
      </View>
    </Animated.View>
  );
};
