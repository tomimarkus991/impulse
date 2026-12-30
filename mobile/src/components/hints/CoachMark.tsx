import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewInstance,
  type ViewStyle,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HINTS, type HintId } from "../../workout/hints";
import type { IconName } from "../ui/Icon";
import type { MenuAnchor } from "../ui/PopoverMenu";
import { CoachMarkBubble, MARK_BLUE } from "./CoachMarkBubble";
import { inHost, placeMark, type HostFrame } from "./hintPlace";

/** How far the ring sits outside its target, and its corners */
const RING_INSET = 5;
const RING_RADIUS = 12;
const RING_OPACITY = 0.9;
const RING_MS = 1600;
/** How far the bubble slides in from its target's side */
const SLIDE = 8;
const ENTER_MS = 280;

const ringLook: ViewStyle = {
  position: "absolute",
  borderWidth: 2,
  borderColor: MARK_BLUE,
  borderRadius: RING_RADIUS,
};

/** The ring growing and fading out, over and over */
const PulsingRing = ({ frame }: { frame: ViewStyle }) => {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: RING_MS, easing: Easing.out(Easing.cubic) }),
      -1,
      false
    );
    return () => cancelAnimation(pulse);
  }, [pulse]);
  const style = useAnimatedStyle(() => ({
    opacity: RING_OPACITY * (1 - pulse.value),
    transform: [{ scale: 1 + 0.15 * pulse.value }],
  }));
  return <Animated.View pointerEvents="none" style={[ringLook, frame, style]} />;
};

/** A blue ring around the target, so it is clear what the bubble is about; still with Reduce Motion */
const TargetRing = ({ frame, still }: { frame: ViewStyle; still: boolean }) =>
  still ? (
    <View pointerEvents="none" style={[ringLook, frame, { opacity: RING_OPACITY }]} />
  ) : (
    <PulsingRing frame={frame} />
  );

/**
 * A coach mark (roadmap 9 ②) pointing at `anchor`, a window rectangle from useHint or useTour. It
 * fills its host (the screen, a Sheet's `front`, the finish page) without a backdrop: everything
 * around it still takes taps. It sits above or below the target, whichever has room, rings the
 * target, and is read out by a screen reader when it appears.
 */
export const CoachMark = ({
  anchor,
  title,
  body,
  icon,
  step,
  action,
  onClose,
}: {
  anchor: MenuAnchor;
  title: string;
  body: string;
  icon?: IconName;
  /** In a tour: this step (from 1) of how many, shown as dots */
  step?: { at: number; of: number };
  /** "Got it", or "Next" in a tour */
  action?: { label: string; onPress: () => void };
  onClose: () => void;
}) => {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const host = useRef<ViewInstance>(null);
  // Where the host sits in the window; the bubble waits for it (one frame)
  const [frame, setFrame] = useState<HostFrame | null>(null);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${title}. ${body}`);
  }, [title, body]);
  const place = placeMark(anchor, {
    width: window.width,
    height: window.height,
    top: insets.top,
    bottom: insets.bottom,
  });
  // Slides away from the target: down when under it (FadeInUp starts above), up when over it
  const entering = reduceMotion
    ? undefined
    : (place.below ? FadeInUp : FadeInDown)
        .duration(ENTER_MS)
        .easing(Easing.out(Easing.cubic))
        .withInitialValues({ translateY: place.below ? -SLIDE : SLIDE });
  return (
    // Above anything the screen raises, as PopoverMenu is
    <View
      ref={host}
      collapsable={false}
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { zIndex: 100, elevation: 100 }]}
      onLayout={() =>
        host.current?.measureInWindow((x, y, _width, height) => setFrame({ x, y, height }))
      }
    >
      {frame && (
        <>
          <TargetRing
            still={reduceMotion}
            frame={{
              left: anchor.x - frame.x - RING_INSET,
              top: anchor.y - frame.y - RING_INSET,
              width: anchor.width + 2 * RING_INSET,
              height: anchor.height + 2 * RING_INSET,
            }}
          />
          <Animated.View
            entering={entering}
            style={{ position: "absolute", ...inHost(place, frame, window.height) }}
          >
            <CoachMarkBubble
              title={title}
              body={body}
              icon={icon}
              step={step}
              action={action}
              onClose={onClose}
              below={place.below}
              arrowX={place.arrowX}
            />
          </Animated.View>
        </>
      )}
    </View>
  );
};

/**
 * A useHint's coach mark while it shows, with that hint's icon; Got it and close end it for good.
 * `title` and `body` are passed in, not read from HINTS, as some are filled in (fillHint).
 */
export const HintMark = ({
  id,
  hint,
  title,
  body,
}: {
  id: HintId;
  hint: { show: boolean; anchor: MenuAnchor | null; close: () => void };
  title: string;
  body: string;
}) =>
  hint.show && hint.anchor ? (
    <CoachMark
      anchor={hint.anchor}
      title={title}
      body={body}
      icon={HINTS[id].icon}
      action={{ label: "Got it", onPress: hint.close }}
      onClose={hint.close}
    />
  ) : null;
