import Ionicons from "@expo/vector-icons/Ionicons";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import React, { useEffect, useState } from "react";
import { Image, LayoutChangeEvent, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: "Calendar", icon: "calendar-outline" },
  progress: { label: "Progress", icon: "trending-up-outline" },
  coach: { label: "Coach", icon: "sparkles-outline" },
  presets: { label: "Presets", icon: "barbell-outline" },
};

const BAR_HEIGHT = 50;
const ICON_SIZE = 22;
const ICON_TOP = 7;
const CLOUD = { width: 46, height: 40 };
const PUFF_MS = 650;
/** The latest a speck starts; the puff runs this much longer so every speck fades all the way */
const MAX_DELAY = 60;
const SPECKS = 10;
const FADE = { duration: 300, easing: Easing.out(Easing.cubic) };

const chalkDust = require("../../../assets/images/chalk-dust.png");

const TabButton = ({
  label,
  icon,
  selected,
  reduceMotion,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: IconName;
  selected: boolean;
  reduceMotion: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) => {
  const scale = useSharedValue(1);
  const shown = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    shown.value = reduceMotion ? Number(selected) : withTiming(Number(selected), FADE);
  }, [selected, reduceMotion]);

  const press = (to: number) => {
    scale.value = reduceMotion ? to : withTiming(to, { duration: 90 });
  };

  const iconStyle = useAnimatedStyle(() => ({
    opacity: 0.3 + 0.7 * shown.value,
    transform: [{ scale: scale.value }],
  }));

  const labelStyle = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ scale: 0.7 + 0.3 * shown.value }],
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => press(0.88)}
      onPressOut={() => press(1)}
      style={styles.tab}
    >
      <Animated.View style={iconStyle}>
        <Ionicons name={icon} size={ICON_SIZE} color={selected ? "#FFFFFF" : "#E5E5E7"} />
      </Animated.View>
      <Animated.Text style={[styles.label, labelStyle]} numberOfLines={1}>
        {label}
      </Animated.Text>
    </Pressable>
  );
};

type Speck = { dx: number; dy: number; size: number; delay: number };

/** Specks fly up and out, mostly upward like chalk off a slapped hand */
const makeSpecks = (): Speck[] =>
  Array.from({ length: SPECKS }, (_, i) => {
    // Spread over an upward fan, jittered so no two puffs look the same
    const angle = Math.PI * (1.08 + (0.84 * (i + Math.random())) / SPECKS);
    const distance = 16 + Math.random() * 18;
    return {
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance,
      size: 2 + Math.random() * 3,
      delay: Math.random() * MAX_DELAY,
    };
  });

const SpeckDot = ({ speck, progress }: { speck: Speck; progress: SharedValue<number> }) => {
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (progress.value * (PUFF_MS + MAX_DELAY) - speck.delay) / PUFF_MS));
    const out = 1 - (1 - p) ** 3; // fast out, slowing down
    return {
      opacity: p === 0 || p === 1 ? 0 : 0.9 * (1 - p ** 1.6),
      transform: [
        { translateX: speck.dx * out },
        // Settles a little as the dust hangs in the air
        { translateY: speck.dy * out + 10 * p * p },
        { scale: 1 + 0.6 * p },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.speck,
        { width: speck.size, height: speck.size, borderRadius: speck.size / 2 },
        style,
      ]}
    />
  );
};

/** One burst of chalk specks around the icon at x; a new `id` starts a new burst */
const Puff = ({ x, id }: { x: number; id: number }) => {
  const progress = useSharedValue(0);
  const [specks] = useState(makeSpecks);
  useEffect(() => {
    progress.value = withTiming(1, { duration: PUFF_MS + MAX_DELAY, easing: Easing.linear });
  }, [progress]);
  return (
    <View key={id} pointerEvents="none" style={[styles.puff, { left: x }]}>
      {specks.map((s, i) => (
        <SpeckDot key={i} speck={s} progress={progress} />
      ))}
    </View>
  );
};

/** Bottom tab bar: pressing a tab dusts up chalk around its icon, a cloud that clears in about a second. */
export const ChalkTabBar = ({ state, emitter, navigateToTab, insets }: BottomTabBarProps) => {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const cloudScale = useSharedValue(1);
  // 0 at rest: the cloud only shows for a moment after a tap, then clears
  const cloudOpacity = useSharedValue(0);
  const [puff, setPuff] = useState<{ id: number; index: number } | null>(null);

  const tabWidth = width / state.routes.length;
  // Over the tapped tab, which may not be selected yet on the frame of the tap
  const cloudX = (puff?.index ?? state.index) * tabWidth + (tabWidth - CLOUD.width) / 2;

  const dustUp = (index: number) => {
    if (reduceMotion) return;
    setPuff(p => ({ id: (p?.id ?? 0) + 1, index }));
    cloudScale.value = withSequence(
      withTiming(0.55, { duration: 0 }),
      withTiming(1.3, { duration: 180, easing: Easing.out(Easing.cubic) }),
      // Keeps spreading as it thins out, like dust settling
      withTiming(1.5, { duration: 900, easing: Easing.out(Easing.quad) })
    );
    cloudOpacity.value = withSequence(
      withTiming(1, { duration: 120, easing: Easing.out(Easing.cubic) }),
      withDelay(250, withTiming(0, { duration: 700, easing: Easing.in(Easing.quad) }))
    );
  };

  const cloudStyle = useAnimatedStyle(() => ({
    opacity: cloudOpacity.value,
    transform: [{ scale: cloudScale.value }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { height: BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom }]}
    >
      <View
        style={styles.row}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 && (
          <Animated.View pointerEvents="none" style={[styles.cloud, { left: cloudX }, cloudStyle]}>
            <Image source={chalkDust} style={styles.cloudImage} />
          </Animated.View>
        )}
        {width > 0 && puff && <Puff key={puff.id} id={puff.id} x={(puff.index + 0.5) * tabWidth} />}
        {state.routes.map((route, index) => {
          const tab = TABS[route.name] ?? {
            label: route.name,
            icon: "ellipse-outline",
          };
          const selected = state.index === index;

          return (
            <TabButton
              key={route.key}
              label={tab.label}
              icon={tab.icon}
              selected={selected}
              reduceMotion={reduceMotion}
              onPress={() => {
                dustUp(index);
                const event = emitter.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!selected && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              }}
              onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
            />
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    backgroundColor: "#171818",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#2c2c2b",
  },
  row: {
    flex: 1,
    flexDirection: "row",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingTop: ICON_TOP,
  },
  label: {
    marginTop: 3,
    color: "#FFFFFF",
    fontFamily: "Rubik-Bold",
    fontSize: 9,
    letterSpacing: 9 * 0.08,
    textTransform: "uppercase",
  },
  cloud: {
    position: "absolute",
    // Centred on the icon, not the whole tab
    top: ICON_TOP + ICON_SIZE / 2 - CLOUD.height / 2,
  },
  puff: {
    position: "absolute",
    top: ICON_TOP + ICON_SIZE / 2,
    width: 0,
    height: 0,
  },
  speck: {
    position: "absolute",
    backgroundColor: "#F2F1EC",
  },
  cloudImage: {
    width: CLOUD.width,
    height: CLOUD.height,
  },
});
