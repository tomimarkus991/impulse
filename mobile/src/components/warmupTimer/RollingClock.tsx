import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { P } from "../P";
import { tallyPath } from "./clockRoll";

const EASE = Easing.out(Easing.cubic);
/** A normal tick's roll */
const TICK_MS = 260;
/** A − / + 5 s count: about 0.35 s for all five seconds */
const TALLY_STEP_MS = 70;

/** One character of the clock: rolls when it changes, up while counting down, down counting up */
const Slot = ({
  char,
  dir,
  duration,
  distance,
  render,
}: {
  char: string;
  /** -1 counting down (the new digit comes up from below), 1 counting up */
  dir: 1 | -1;
  duration: number;
  distance: number;
  render: (c: string) => React.ReactNode;
}) => {
  const [previous, setPrevious] = useState<string | null>(null);
  const last = useRef(char);
  const progress = useSharedValue(1);
  const direction = useSharedValue<1 | -1>(dir);
  const done = () => setPrevious(null);

  // Before paint, so the new digit never shows a frame in its final place
  useLayoutEffect(() => {
    if (last.current === char) return;
    direction.value = dir;
    setPrevious(last.current);
    last.current = char;
    progress.value = 0;
    progress.value = withTiming(1, { duration, easing: EASE }, finished => {
      if (finished) runOnJS(done)();
    });
    // Only a new character starts a roll; dir and duration come with it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char]);

  const incoming = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: -direction.value * distance * (1 - progress.value) }],
  }));
  const outgoing = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: direction.value * distance * progress.value }],
  }));

  return (
    <View style={{ overflow: "hidden" }}>
      <Animated.View style={incoming}>{render(char)}</Animated.View>
      {previous != null && (
        // Keeps the slot as wide as the old digit while it rolls out ("1" is narrower than "0")
        <View style={{ height: 0, overflow: "hidden", opacity: 0 }}>{render(previous)}</View>
      )}
      {previous != null && (
        <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0 }, outgoing]}>
          {render(previous)}
        </Animated.View>
      )}
    </View>
  );
};

/**
 * The timer's big countdown. Each second only the digits that change roll up (0:12 → 0:11 moves
 * just the "2"). A − / + 5 s change counts through every second between, rolling down going up.
 * A new step or half goes straight to its time. Reanimated skips the motion with Reduce Motion.
 */
export const RollingClock = ({
  seconds,
  format,
  color,
  className,
  distance = 55,
}: {
  seconds: number;
  /** How the seconds read, e.g. "0:12", or "3" in the switch */
  format: (s: number) => string;
  color: string;
  className: string;
  /** How far a digit travels, in points (about half the line height) */
  distance?: number;
}) => {
  const [shown, setShown] = useState(seconds);
  const [motion, setMotion] = useState<{ dir: 1 | -1; duration: number }>({
    dir: -1,
    duration: TICK_MS,
  });
  const shownRef = useRef(seconds);

  useEffect(() => {
    const path = tallyPath(shownRef.current, seconds);
    if (!path.length) return;
    const dir: 1 | -1 = seconds > shownRef.current ? 1 : -1;
    const show = (s: number, duration: number) => {
      shownRef.current = s;
      setMotion({ dir, duration });
      setShown(s);
    };
    if (path.length === 1) {
      show(path[0], TICK_MS);
      return;
    }
    // A − / + 5 s count: one second every 70 ms, each roll a little longer so they overlap
    let i = 0;
    show(path[i++], TALLY_STEP_MS * 1.6);
    const id = setInterval(() => {
      show(path[i++], TALLY_STEP_MS * 1.6);
      if (i >= path.length) clearInterval(id);
    }, TALLY_STEP_MS);
    // A new target (a tick, another press) stops this count and starts from where it got to
    return () => clearInterval(id);
  }, [seconds]);

  // A jump (a new step, a tick) shows at once, in the render that brought it: waiting for the
  // effect showed the old step's last second on the new step while its set was being logged
  const text = format(tallyPath(shown, seconds).length === 1 ? seconds : shown);
  const render = (c: string) => (
    <P
      className={className}
      fontFamily="Rubik-ExtraBold"
      style={{ fontVariant: ["tabular-nums"], color }}
    >
      {c}
    </P>
  );
  return (
    <View
      className="flex-row justify-center"
      accessible
      accessibilityRole="timer"
      accessibilityLabel={format(seconds)}
      accessibilityLiveRegion="polite"
    >
      {[...text].map((c, i) => (
        // Keyed from the right, so the seconds keep their slots when "9:59" becomes "10:00"
        <Slot
          key={text.length - i}
          char={c}
          dir={motion.dir}
          duration={motion.duration}
          distance={distance}
          render={render}
        />
      ))}
    </View>
  );
};
