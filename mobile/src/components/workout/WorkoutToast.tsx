import React, { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  SlideInUp,
  SlideOutUp,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { P } from "../P";

const VISIBLE_MS = 1600;
/** How long a toast with Undo stays: long enough to read it and reach the button */
export const UNDO_MS = 15000;
const BLUE = "#0A84FF";

export type Toast = {
  id: number;
  /** An emoji in a green circle, e.g. 💪 for a cheer */
  icon?: string;
  title: string;
  detail: string;
  /** How long it stays; 1.6 s by default */
  ms?: number;
  /** A button on the right, e.g. Undo; a blue line under the toast drains until it goes */
  action?: { label: string; onPress: () => void };
};

/** The line under a toast with a button, draining over the toast's time. */
const Drain = ({ ms }: { ms: number }) => {
  const left = useSharedValue(1);
  useEffect(() => {
    left.value = withTiming(0, { duration: ms, easing: Easing.linear });
  }, []);
  const style = useAnimatedStyle(() => ({ width: `${left.value * 100}%` }));
  return (
    <Animated.View
      className="absolute bottom-0 left-0 h-[3px]"
      style={[{ backgroundColor: BLUE }, style]}
    />
  );
};

/**
 * A quick toast that drops in from the top, e.g. "💪 Looking strong · Set 5 added · Dips", and
 * slides back up on its own. A newer toast replaces it (each has its own id).
 */
export const WorkoutToast = ({ toast, onDone }: { toast: Toast; onDone: () => void }) => {
  const insets = useSafeAreaInsets();
  const ms = toast.ms ?? VISIBLE_MS;

  useEffect(() => {
    const timeout = setTimeout(onDone, ms);
    return () => clearTimeout(timeout);
  }, [toast.id]);

  return (
    <Animated.View
      entering={SlideInUp.duration(220).easing(Easing.out(Easing.cubic))}
      exiting={SlideOutUp.duration(200)}
      accessibilityLiveRegion="polite"
      pointerEvents={toast.action ? "box-none" : "none"}
      className="absolute flex-row items-center gap-3 py-2.5 pl-3 pr-2 overflow-hidden left-4 right-4 rounded-[18px] bg-[#2c2c2b]"
      style={{ top: insets.top + 8, elevation: 8, zIndex: 50, minHeight: 56 }}
    >
      {toast.icon && (
        <View className="items-center justify-center rounded-full size-9 bg-[#30D15833]">
          <P className="text-[18px]">{toast.icon}</P>
        </View>
      )}
      <View className={toast.icon ? "flex-1" : "flex-1 pl-1"}>
        <P className="text-base" fontFamily="Rubik-Medium" numberOfLines={1}>
          {toast.title}
        </P>
        <P className="text-[13px] text-[#a1a1a6]" numberOfLines={1}>
          {toast.detail}
        </P>
      </View>
      {toast.action && (
        <Pressable
          accessibilityRole="button"
          onPress={toast.action.onPress}
          className="justify-center h-11 px-3.5"
          hitSlop={6}
        >
          <P className="text-base" fontFamily="Rubik-SemiBold" style={{ color: BLUE }}>
            {toast.action.label}
          </P>
        </Pressable>
      )}
      {toast.action && <Drain ms={ms} />}
    </Animated.View>
  );
};
