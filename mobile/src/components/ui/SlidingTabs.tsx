import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

type Option<T extends string> = { value: T; label: string };

const PAD = 4;
const easeOut = Easing.out(Easing.ease);

const Item = ({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) => {
  const opacity = useSharedValue(selected ? 1 : 0.2);
  const scale = useSharedValue(1);

  useEffect(() => {
    opacity.value = withTiming(selected ? 1 : 0.2, {
      duration: 600,
      easing: easeOut,
    });
  }, [selected, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      onPressIn={() => (scale.value = withTiming(0.9, { duration: 100 }))}
      onPressOut={() =>
        (scale.value = withTiming(1, {
          duration: 200,
          easing: Easing.in(Easing.ease),
        }))
      }
      style={{ flex: 1, zIndex: 1 }}
    >
      <Animated.Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          {
            paddingVertical: 10,
            paddingHorizontal: 4,
            textAlign: "center",
            fontSize: 15,
            fontFamily: "Rubik-SemiBold",
            color: selected ? "#0A84FF" : "#E5E5E7",
          },
          style,
        ]}
      >
        {label}
      </Animated.Text>
    </Pressable>
  );
};

/** Segmented control with a pill that slides under the selected item (design-library SlidingTabs). */
export const SlidingTabs = <T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) => {
  const [width, setWidth] = useState(0);
  const pillWidth = (width - PAD * 2) / options.length;
  const index = Math.max(
    0,
    options.findIndex(o => o.value === value)
  );
  const x = useSharedValue(0);
  const shownIndex = useRef(index);

  useEffect(() => {
    // A new selection slides; a layout change (first measure, rotation) jumps into place
    const target = index * pillWidth;
    x.value =
      shownIndex.current === index
        ? target
        : withTiming(target, { duration: 400, easing: easeOut });
    shownIndex.current = index;
  }, [index, pillWidth, x]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={{
        flexDirection: "row",
        padding: PAD,
        borderRadius: 12,
        backgroundColor: "#2c2c2b",
      }}
    >
      {width > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: PAD,
              bottom: PAD,
              left: PAD,
              width: pillWidth,
              borderRadius: 10,
              backgroundColor: "#3a3a39",
            },
            pillStyle,
          ]}
        />
      )}
      {options.map(o => (
        <Item
          key={o.value}
          label={o.label}
          selected={o.value === value}
          onPress={() => onChange(o.value)}
        />
      ))}
    </View>
  );
};
