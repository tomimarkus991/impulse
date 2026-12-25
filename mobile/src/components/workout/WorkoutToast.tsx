import React, { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  SlideInDown,
  SlideInUp,
  SlideOutDown,
  SlideOutUp,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { P } from "../P";

/** Long enough to read between sets */
const VISIBLE_MS = 8000;
/** How long a toast with Undo stays: long enough to read it and reach the button */
export const UNDO_MS = 15000;
const BLUE = "#0A84FF";
const GOLD = "#FFD60A";

export type Toast = {
  id: number;
  /** An emoji in a green circle, e.g. 💪 for a cheer */
  icon?: string;
  title: string;
  detail: string;
  /** "gold" for a new best: a gold circle, title and edge */
  tone?: "gold";
  /** How long it stays; 8 s by default */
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
 * A quick toast, e.g. "💪 Looking strong · Set 5 added · Dips", that drops in from the top and
 * slides back up on its own; with `bottom` it rises that far above the screen's bottom instead,
 * clear of the rest countdown at the top. A newer toast replaces it (each has its own id).
 */
export const WorkoutToast = ({
  toast,
  onDone,
  bottom,
}: {
  toast: Toast;
  onDone: () => void;
  bottom?: number;
}) => {
  const insets = useSafeAreaInsets();
  const ms = toast.ms ?? VISIBLE_MS;

  useEffect(() => {
    const timeout = setTimeout(onDone, ms);
    return () => clearTimeout(timeout);
  }, [toast.id]);

  return (
    <Animated.View
      entering={(bottom != null ? SlideInDown : SlideInUp)
        .duration(220)
        .easing(Easing.out(Easing.cubic))}
      exiting={(bottom != null ? SlideOutDown : SlideOutUp).duration(200)}
      accessibilityLiveRegion="polite"
      pointerEvents={toast.action ? "box-none" : "none"}
      className="absolute flex-row items-center gap-3 py-2.5 pl-3 pr-2 overflow-hidden left-4 right-4 rounded-[18px] bg-[#2c2c2b]"
      style={{
        ...(bottom != null ? { bottom } : { top: insets.top + 8 }),
        elevation: 8,
        zIndex: 50,
        minHeight: 56,
        ...(toast.tone === "gold" && { borderWidth: 1, borderColor: `${GOLD}66` }),
      }}
    >
      {toast.icon && (
        <View
          className="items-center justify-center rounded-full size-9"
          style={{ backgroundColor: toast.tone === "gold" ? `${GOLD}33` : "#30D15833" }}
        >
          <P className="text-[18px]">{toast.icon}</P>
        </View>
      )}
      <View className={toast.icon ? "flex-1" : "flex-1 pl-1"}>
        <P
          className="text-base"
          fontFamily="Rubik-Medium"
          numberOfLines={1}
          style={toast.tone === "gold" ? { color: GOLD } : undefined}
        >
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
