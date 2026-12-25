import * as Haptics from "expo-haptics";
import React from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { WARMUP_ORANGE } from "../warmups/ReadyWarmupCard";

/** "+5" in the ring's plenty green, "−5" in warm-up orange */
const PLUS_GREEN = "#4ADE80";
const RISE = 26;

/**
 * The player's small − 5 s / + 5 s: a light buzz the moment it's touched, and a "+5" or "−5" that
 * rises off the button and fades while the clock counts to the new time.
 */
export const AdjustButton = ({ delta, onPress }: { delta: 5 | -5; onPress: () => void }) => {
  const rise = useSharedValue(1);
  const floatStyle = useAnimatedStyle(() => ({
    opacity: 1 - rise.value,
    transform: [{ translateY: -RISE * rise.value }],
  }));
  const plus = delta > 0;
  return (
    <View>
      <Animated.View
        pointerEvents="none"
        className="absolute left-0 right-0 items-center"
        style={[{ top: -18 }, floatStyle]}
      >
        <P
          className="text-[15px]"
          fontFamily="Rubik-ExtraBold"
          style={{ color: plus ? PLUS_GREEN : WARMUP_ORANGE }}
        >
          {plus ? "+5" : "−5"}
        </P>
      </Animated.View>
      <RealButton
        variant="neutral"
        size="pillSm"
        icon={plus ? "add" : "remove"}
        title="5 s"
        accessibilityLabel={plus ? "5 seconds more" : "5 seconds less"}
        onPressIn={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})}
        onPress={() => {
          rise.value = 0;
          rise.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
          onPress();
        }}
      />
    </View>
  );
};
