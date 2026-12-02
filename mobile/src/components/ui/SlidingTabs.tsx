import React, { useEffect, useRef, useState } from "react";
import { GestureResponderEvent, Pressable, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

type Option<T extends string> = { value: T; label: string };
/** default: grey pill, blue label. primary: blue pill with a lip and glow, white label. */
type Tone = "default" | "primary";

const PAD = 4;
const RIPPLE = 120;
const easeOut = Easing.out(Easing.ease);

const Item = ({
  label,
  selected,
  tone,
  onPress,
}: {
  label: string;
  selected: boolean;
  tone: Tone;
  onPress: () => void;
}) => {
  const reduceMotion = useReducedMotion();
  const restOpacity = tone === "primary" ? 0.45 : 0.2;
  const opacity = useSharedValue(selected ? 1 : restOpacity);
  const scale = useSharedValue(1);
  // Touch ripple: a soft white circle that grows from the finger and fades out
  const ripple = useSharedValue(0);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });

  useEffect(() => {
    opacity.value = withTiming(selected ? 1 : restOpacity, {
      duration: reduceMotion ? 0 : 600,
      easing: easeOut,
    });
  }, [selected, opacity, restOpacity, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: ripple.value === 0 ? 0 : 0.3 * (1 - ripple.value),
    transform: [{ scale: 0.1 + ripple.value }],
  }));

  const pressIn = (e: GestureResponderEvent) => {
    scale.value = withTiming(0.9, { duration: 100 });
    if (reduceMotion) return;
    setOrigin({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY });
    ripple.value = 0;
    ripple.value = withTiming(1, { duration: 450, easing: easeOut });
  };

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      onPressIn={pressIn}
      onPressOut={() =>
        (scale.value = withTiming(1, {
          duration: 200,
          easing: Easing.in(Easing.ease),
        }))
      }
      style={{ flex: 1, zIndex: 1, borderRadius: 10, overflow: "hidden" }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: origin.x - RIPPLE / 2,
            top: origin.y - RIPPLE / 2,
            width: RIPPLE,
            height: RIPPLE,
            borderRadius: RIPPLE / 2,
            backgroundColor: "#fff",
          },
          rippleStyle,
        ]}
      />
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
            color: selected ? (tone === "primary" ? "#fff" : "#0A84FF") : "#E5E5E7",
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
  tone = "default",
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  tone?: Tone;
}) => {
  const reduceMotion = useReducedMotion();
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
      shownIndex.current === index || reduceMotion
        ? target
        : withTiming(target, { duration: 400, easing: easeOut });
    shownIndex.current = index;
  }, [index, pillWidth, x, reduceMotion]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  const primary = tone === "primary";

  return (
    <View
      accessibilityRole="tablist"
      onLayout={e => {
        // Place the pill before it is first drawn; otherwise it shows on the first option for a
        // frame and then jumps to the selected one
        const w = e.nativeEvent.layout.width;
        x.value = index * ((w - PAD * 2) / options.length);
        shownIndex.current = index;
        setWidth(w);
      }}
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
              backgroundColor: primary ? "#0060c0" : "#3a3a39",
            },
            // The primary pill gets a lip: its darker colour shows under the face (not a bottom
            // border, which thins out at the corners on Android)
            primary && {
              paddingBottom: 3,
              shadowColor: "#0A84FF",
              shadowOpacity: 0.5,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 4,
            },
            pillStyle,
          ]}
        >
          {primary && <View style={{ flex: 1, borderRadius: 10, backgroundColor: "#0A84FF" }} />}
        </Animated.View>
      )}
      {options.map(o => (
        <Item
          key={o.value}
          label={o.label}
          tone={tone}
          selected={o.value === value}
          onPress={() => onChange(o.value)}
        />
      ))}
    </View>
  );
};
