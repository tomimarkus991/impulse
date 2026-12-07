import Ionicons from "@expo/vector-icons/Ionicons";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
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
const FADE = { duration: 300, easing: Easing.out(Easing.cubic) };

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

/** Bottom tab bar: the selected tab's icon brightens and its label fades in. */
export const AppTabBar = ({ state, emitter, navigateToTab, insets }: BottomTabBarProps) => {
  const reduceMotion = useReducedMotion();

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { height: BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom }]}
    >
      <View style={styles.row}>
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
});
