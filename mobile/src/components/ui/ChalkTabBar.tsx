import Ionicons from "@expo/vector-icons/Ionicons";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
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
  coach: { label: "Coach", icon: "sparkles-outline" },
  presets: { label: "Presets", icon: "barbell-outline" },
};

const BAR_HEIGHT = 50;
const ICON_SIZE = 22;
const ICON_TOP = 7;
const CLOUD = { width: 46, height: 40 };
// Drifts past the new tab and settles back, like cubic-bezier(.34,1.4,.64,1)
const DRIFT = { duration: 450, easing: Easing.bezier(0.34, 1.4, 0.64, 1) };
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
    shown.value = reduceMotion
      ? Number(selected)
      : withTiming(Number(selected), FADE);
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
        <Ionicons
          name={icon}
          size={ICON_SIZE}
          color={selected ? "#FFFFFF" : "#E5E5E7"}
        />
      </Animated.View>
      <Animated.Text style={[styles.label, labelStyle]} numberOfLines={1}>
        {label}
      </Animated.Text>
    </Pressable>
  );
};

/** Bottom tab bar where a soft chalk-dust cloud drifts behind the selected icon. */
export const ChalkTabBar = ({
  state,
  navigation,
  insets,
}: BottomTabBarProps) => {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const cloudX = useSharedValue(0);
  const placed = useRef(false);

  const tabWidth = width / state.routes.length;

  useEffect(() => {
    if (!width) return;

    const x = state.index * tabWidth + (tabWidth - CLOUD.width) / 2;
    // The first placement and reduced motion jump straight to the tab
    cloudX.value = placed.current && !reduceMotion ? withTiming(x, DRIFT) : x;
    placed.current = true;
  }, [state.index, tabWidth, reduceMotion]);

  const cloudStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: cloudX.value }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        { height: BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom },
      ]}
    >
      <View
        style={styles.row}
        onLayout={(e: LayoutChangeEvent) =>
          setWidth(e.nativeEvent.layout.width)
        }
      >
        {width > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[styles.cloud, cloudStyle]}
          >
            <Image source={chalkDust} style={styles.cloudImage} />
          </Animated.View>
        )}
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
                const event = navigation.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!selected && !event.defaultPrevented) {
                  navigation.navigate(route.name, route.params);
                }
              }}
              onLongPress={() =>
                navigation.emit({ type: "tabLongPress", target: route.key })
              }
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
    left: 0,
    // Centred on the icon, not the whole tab
    top: ICON_TOP + ICON_SIZE / 2 - CLOUD.height / 2,
  },
  cloudImage: {
    width: CLOUD.width,
    height: CLOUD.height,
  },
});
