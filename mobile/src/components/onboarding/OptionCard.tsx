import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { P } from "../P";
import { Icon, type IconName } from "../ui/Icon";
import { Lip } from "../ui/Lip";
import { tint } from "../ui/tint";

const FACE = "#2c2c2b";
const EASE = Easing.out(Easing.cubic);
const GLINT_W = 90;

/**
 * What a pick does, as a badge's unlock does: the icon tile turns in, the check fades up and a
 * glint sweeps the card, with a light haptic. Only on a new pick; a card already picked when
 * it mounts (Back to this question) shows still. Reduced motion keeps the haptic only.
 */
const usePickMotion = (selected: boolean) => {
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(0);
  const check = useSharedValue(selected ? 1 : 0);
  const glint = useSharedValue(-1);
  const was = useRef(selected);
  useEffect(() => {
    const before = was.current;
    was.current = selected;
    if (!selected) {
      check.value = 0;
      return;
    }
    if (before) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (reduceMotion) {
      check.value = 1;
      return;
    }
    turn.value = 90;
    turn.value = withTiming(0, { duration: 380, easing: EASE });
    check.value = withTiming(1, { duration: 220, easing: EASE });
    glint.value = -1;
    glint.value = withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) });
  }, [selected, reduceMotion, turn, check, glint]);
  const tile = useAnimatedStyle(() => ({
    transform: [{ perspective: 300 }, { rotateY: `${turn.value}deg` }],
  }));
  const tick = useAnimatedStyle(() => ({
    opacity: check.value,
    transform: [{ scale: 0.6 + 0.4 * check.value }],
  }));
  return { tile, tick, glint };
};

/** The light band a pick sweeps across the card; `width` is the card's. */
const Glint = ({ glint, width }: { glint: { value: number }; width: number }) => {
  const style = useAnimatedStyle(() => ({
    opacity: glint.value > -1 && glint.value < 1 ? 1 : 0,
    transform: [{ translateX: -GLINT_W + (glint.value + 1) * 0.5 * (width + GLINT_W) }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width: GLINT_W }, style]}
    >
      <LinearGradient
        colors={["#ffffff00", "#ffffff40", "#ffffff00"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
};

/**
 * A colour-coded icon tile: the icon in its own colours on a dark wash of its hue, stronger on
 * a picked card so it still stands out from the card's own wash.
 */
export const IconTile = ({
  icon,
  color,
  size,
  picked = false,
}: {
  icon: IconName;
  color: string;
  size: number;
  picked?: boolean;
}) => (
  <View
    className="items-center justify-center"
    style={{
      width: size,
      height: size,
      borderRadius: size * 0.3,
      backgroundColor: tint(color, picked ? 0.5 : 0.28),
    }}
  >
    <Icon name={icon} size={size * 0.58} />
  </View>
);

/**
 * An onboarding answer as a lipped card: a colour-coded icon tile, the label and a hint. Picked,
 * it takes its colour with a ✓ badge. Pressing sinks it on its lip like a RealButton.
 */
export const OptionCard = ({
  icon,
  color,
  title,
  hint,
  selected,
  onPress,
  accessibilityLabel,
}: {
  icon: IconName;
  color: string;
  title: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}) => {
  const { tile, tick, glint } = usePickMotion(selected);
  const [width, setWidth] = React.useState(0);
  const face = selected ? tint(color, 0.24) : FACE;
  const compact = !hint;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (hint ? `${title}. ${hint}` : title)}
      accessibilityState={{ selected }}
      onPress={onPress}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
    >
      {({ pressed }) => (
        <Lip
          pressed={pressed}
          lip={5}
          sink={3}
          color={face}
          lipColor={selected ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0.5)"}
          radius={16}
          faceStyle={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: compact ? 10 : 12,
            borderWidth: 2,
            borderColor: selected ? color : FACE,
            overflow: "hidden",
          }}
        >
          <Animated.View style={tile}>
            <IconTile icon={icon} color={color} size={compact ? 38 : 46} picked={selected} />
          </Animated.View>
          <View className="flex-1">
            <P className="text-[17px]" fontFamily="Rubik-SemiBold">
              {title}
            </P>
            {hint && <P className="text-[13px] text-[#a1a1a6] mt-0.5">{hint}</P>}
          </View>
          <Animated.View
            style={[{ width: 26, height: 26, borderRadius: 8, backgroundColor: color }, tick]}
            className="items-center justify-center"
          >
            <Icon name="check" size={16} color="#FFFFFF" />
          </Animated.View>
          {width > 0 && <Glint glint={glint} width={width} />}
        </Lip>
      )}
    </Pressable>
  );
};
