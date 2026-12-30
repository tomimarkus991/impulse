import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import type { HintRef } from "../hints/hintController";
import { Icon, type IconName } from "./Icon";
import { LIVING, LivingFace } from "./LivingFace";
import Animated, {
  Easing,
  interpolateColor,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";

/**
 * `icon` sits left of the label: in colour on the picked tab, one dimmed colour on the rest.
 * `dot` is a small circle in that colour after the label (the edit form's changed tabs).
 */
type Option<T extends string> = {
  value: T;
  label: string;
  icon?: IconName;
  dot?: string;
  /** What the dot means, read after the label; "changed" by default */
  dotLabel?: string;
  /** Gets this tab's view, so a coach mark can point at it */
  targetRef?: HintRef;
};

const PAD = 4;
const SLIDE = { duration: 220, easing: Easing.out(Easing.cubic) };
/** The pill's landing: flattens a little as the slide ends, then settles (no overshoot) */
const SQUASH = 0.92;
const land = () =>
  withSequence(
    withDelay(SLIDE.duration - 60, withTiming(SQUASH, { duration: 70 })),
    withTiming(1, { duration: 160, easing: Easing.out(Easing.cubic) })
  );

const Item = ({
  label,
  icon,
  dot,
  dotLabel = "changed",
  targetRef,
  index,
  x,
  pillWidth,
  selected,
  fontSize,
  onPress,
}: {
  label: string;
  icon?: IconName;
  dot?: string;
  dotLabel?: string;
  targetRef?: HintRef;
  index: number;
  /** Where the pill is, so the label lights up as the pill arrives rather than after a render */
  x: SharedValue<number>;
  pillWidth: number;
  selected: boolean;
  fontSize: number;
  onPress: () => void;
}) => {
  const restOpacity = 0.45;
  const on = "#ffffff";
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
      ref={targetRef}
      accessibilityRole="tab"
      accessibilityLabel={dot ? `${label}, ${dotLabel}` : undefined}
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

/**
 * Segmented control with a pill that slides under the selected item (design-library SlidingTabs):
 * the living blue pill (LivingFace) with a lip and glow, a small squash as it lands, white label.
 */
export const SlidingTabs = <T extends string>({
  options,
  value,
  onChange,
  fontSize = 15,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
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
  const squash = useSharedValue(1);
  // The option the pill is on or heading to, and the pill width it was placed with
  const shownIndex = useRef(index);
  const placedWidth = useRef(pillWidth);

  const slideTo = (i: number) => {
    const target = i * pillWidth;
    x.value = reduceMotion ? target : withTiming(target, SLIDE);
    if (!reduceMotion) squash.value = land();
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
    transform: [{ translateX: x.value }, { scaleX: 2 - squash.value }, { scaleY: squash.value }],
  }));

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
              backgroundColor: LIVING.lip,
              // A lip: its darker colour shows under the face (not a bottom border, which thins
              // out at the corners on Android)
              paddingBottom: 3,
              shadowColor: LIVING.glow,
              shadowOpacity: 0.6,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 4,
            },
            pillStyle,
          ]}
        >
          <View style={{ flex: 1, borderRadius: 10, overflow: "hidden" }}>
            <LivingFace radius={10} />
          </View>
        </Animated.View>
      )}
      {options.map((o, i) => (
        <Item
          key={o.value}
          label={o.label}
          icon={o.icon}
          dot={o.dot}
          dotLabel={o.dotLabel}
          targetRef={o.targetRef}
          index={i}
          x={x}
          pillWidth={pillWidth}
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
