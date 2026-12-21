import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Icon, type IconName } from "./Icon";
import Animated, {
  Easing,
  interpolateColor,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

/**
 * `icon` sits left of the label: in colour on the picked tab, one dimmed colour on the rest.
 * `dot` is a small circle in that colour after the label (the edit form's changed tabs).
 */
type Option<T extends string> = { value: T; label: string; icon?: IconName; dot?: string };
/** default: grey pill, blue label. primary: blue pill with a lip and glow, white label. */
type Tone = "default" | "primary";

const PAD = 4;
const SLIDE = { duration: 220, easing: Easing.out(Easing.cubic) };

const Item = ({
  label,
  icon,
  dot,
  index,
  x,
  pillWidth,
  selected,
  tone,
  fontSize,
  onPress,
}: {
  label: string;
  icon?: IconName;
  dot?: string;
  index: number;
  /** Where the pill is, so the label lights up as the pill arrives rather than after a render */
  x: SharedValue<number>;
  pillWidth: number;
  selected: boolean;
  tone: Tone;
  fontSize: number;
  onPress: () => void;
}) => {
  const restOpacity = tone === "primary" ? 0.45 : 0.2;
  const on = tone === "primary" ? "#ffffff" : "#0A84FF";
  const scale = useSharedValue(1);

  // 1 with the pill right under this label, 0 a whole pill away
  const lit = (v: number) => {
    "worklet";
    return pillWidth > 0 ? Math.max(0, 1 - Math.abs(v / pillWidth - index)) : selected ? 1 : 0;
  };
  // The icon dims with the label, so opacity and scale go on the row they share
  const rowStyle = useAnimatedStyle(() => ({
    opacity: restOpacity + (1 - restOpacity) * lit(x.value),
    transform: [{ scale: scale.value }],
  }));
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(lit(x.value), [0, 1], ["#E5E5E7", on]),
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={dot ? `${label}, changed` : undefined}
      accessibilityState={{ selected }}
      onPress={onPress}
      onPressIn={() => (scale.value = withTiming(0.9, { duration: 100 }))}
      onPressOut={() =>
        (scale.value = withTiming(1, { duration: 200, easing: Easing.in(Easing.ease) }))
      }
      style={{ flex: 1, zIndex: 1, borderRadius: 10 }}
    >
      <Animated.View
        style={[
          {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 10,
            paddingHorizontal: 4,
          },
          rowStyle,
        ]}
      >
        {icon && (
          <Icon
            name={icon}
            size={Math.round(fontSize * 1.5)}
            color={selected ? undefined : "#E5E5E7"}
          />
        )}
        <Animated.Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            { flexShrink: 1, textAlign: "center", fontSize, fontFamily: "Rubik-SemiBold" },
            textStyle,
          ]}
        >
          {label}
        </Animated.Text>
        {dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} />}
      </Animated.View>
    </Pressable>
  );
};

/** Segmented control with a pill that slides under the selected item (design-library SlidingTabs). */
export const SlidingTabs = <T extends string>({
  options,
  value,
  onChange,
  tone = "default",
  fontSize = 15,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  tone?: Tone;
  /** Smaller for many or long labels: Android doesn't shrink a label that doesn't fit */
  fontSize?: number;
}) => {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const pillWidth = (width - PAD * 2) / options.length;
  const index = Math.max(
    0,
    options.findIndex(o => o.value === value)
  );
  const x = useSharedValue(0);
  // The option the pill is on or heading to, and the pill width it was placed with
  const shownIndex = useRef(index);
  const placedWidth = useRef(pillWidth);

  const slideTo = (i: number) => {
    const target = i * pillWidth;
    x.value = reduceMotion ? target : withTiming(target, SLIDE);
    shownIndex.current = i;
  };

  useEffect(() => {
    // A tap has already sent the pill on its way. This catches a value set from outside (slides)
    // and a layout change (jumps into place).
    if (shownIndex.current !== index) slideTo(index);
    else if (placedWidth.current !== pillWidth) x.value = index * pillWidth;
    placedWidth.current = pillWidth;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, pillWidth]);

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
        const pw = (w - PAD * 2) / options.length;
        x.value = index * pw;
        shownIndex.current = index;
        placedWidth.current = pw;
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
      {options.map((o, i) => (
        <Item
          key={o.value}
          label={o.label}
          icon={o.icon}
          dot={o.dot}
          index={i}
          x={x}
          pillWidth={pillWidth}
          tone={tone}
          fontSize={fontSize}
          selected={o.value === value}
          onPress={() => {
            // Move the pill now, on the UI thread; the screen behind may take a while to render
            if (i !== shownIndex.current) slideTo(i);
            onChange(o.value);
          }}
        />
      ))}
    </View>
  );
};
