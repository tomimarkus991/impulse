import React, { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { LEVELS, type Level } from "../../workout/exerciseFilter";
import { P } from "../P";

type Look = {
  /** Picked: the bar's fill, bottom colour first when it is a gradient */
  fill: [string, string];
  lip: string;
  text: string;
  /** Not picked: a dim tint of the level's colour */
  idle: string;
  idleLip: string;
  idleText: string;
  /** A soft halo behind the picked bar */
  glow?: string;
};

const LOOKS: Record<Level, Look> = {
  beginner: {
    fill: ["#30D158", "#30D158"],
    lip: "#1f8c3b",
    text: "#0b2e19",
    idle: "#2a3a2e",
    idleLip: "#18231b",
    idleText: "#7fd99a",
  },
  intermediate: {
    fill: ["#0A84FF", "#0A84FF"],
    lip: "#0658ab",
    text: "#fff",
    idle: "#25324a",
    idleLip: "#161e2d",
    idleText: "#8ab8ff",
  },
  advanced: {
    fill: ["#BF5AF2", "#BF5AF2"],
    lip: "#7f3ca3",
    text: "#fff",
    idle: "#36284a",
    idleLip: "#20172d",
    idleText: "#c79bff",
    glow: "#BF5AF2",
  },
  expert: {
    fill: ["#FF453A", "#FF9F0A"],
    lip: "#a82d26",
    text: "#fff",
    idle: "#4a2a1f",
    idleLip: "#2d1912",
    idleText: "#ffa070",
    glow: "#FF6A28",
  },
  elite: {
    fill: ["#FF3D17", "#FFC233"],
    lip: "#9e2410",
    text: "#3a0d00",
    idle: "#4a1a12",
    idleLip: "#240c09",
    idleText: "#ffcf70",
    glow: "#FF5014",
  },
};

const SHORT: Record<Level, string> = {
  beginner: "Beginner",
  intermediate: "Intermed.",
  advanced: "Advanced",
  expert: "Expert",
  elite: "Elite",
};

// Taller with the level, so the row reads as rising difficulty
const HEIGHT: Record<Level, number> = {
  beginner: 48,
  intermediate: 62,
  advanced: 76,
  expert: 90,
  elite: 104,
};
const FLAME_ROOM = 26;
const LIP = 4;

/** Repeats `to` and back for ever; still when motion is reduced. */
const usePulse = (ms: number, on: boolean, delay = 0) => {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!on || reduceMotion) {
      t.value = 0;
      return;
    }
    t.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: ms / 2, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: ms / 2, easing: Easing.inOut(Easing.sin) })
        ),
        -1
      )
    );
  }, [on, reduceMotion]);
  return t;
};

const Fill = ({ look, picked, id }: { look: Look; picked: boolean; id: string }) =>
  picked && look.fill[0] !== look.fill[1] ? (
    <Svg style={{ position: "absolute", inset: 0 }} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor={look.fill[0]} />
          <Stop offset="1" stopColor={look.fill[1]} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  ) : null;

const FLAME_PATH = "M12 0 C15 7 24 13 24 22 A12 12 0 0 1 0 22 C0 15 6 11 7 4 C9 8 11 6 12 0 Z";

/** One flickering flame; its bottom stays put while it stretches and sways. */
const Flame = ({
  left,
  width,
  height,
  ms,
  delay,
  live,
}: {
  left: string;
  width: number;
  height: number;
  ms: number;
  delay: number;
  live: boolean;
}) => {
  const t = usePulse(ms, true, delay);
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: 0.9 + t.value * 0.25 }, { skewX: `${(t.value - 0.5) * 10}deg` }],
  }));
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          bottom: 0,
          left: left as `${number}%`,
          width,
          height,
          transformOrigin: "50% 100%",
          opacity: live ? 1 : 0.6,
        },
        style,
      ]}
    >
      <Svg width={width} height={height} viewBox="0 0 24 34">
        <Defs>
          <RadialGradient id="flame" cx="50%" cy="75%" r="60%">
            <Stop offset="0" stopColor="#FFF3B0" />
            <Stop offset="0.35" stopColor="#FFB020" />
            <Stop offset="1" stopColor="#FF3D17" />
          </RadialGradient>
        </Defs>
        <Path d={FLAME_PATH} fill="url(#flame)" />
      </Svg>
    </Animated.View>
  );
};

/** A spark that drifts up from the flames and fades. */
const Ember = ({ left, drift, delay }: { left: string; drift: number; delay: number }) => {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    t.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), -1)
    );
  }, [reduceMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.15 ? t.value / 0.15 : 1 - t.value,
    transform: [{ translateY: -46 * t.value }, { translateX: drift * t.value }],
  }));
  if (reduceMotion) return null;
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          bottom: 14,
          left: left as `${number}%`,
          width: 3,
          height: 3,
          borderRadius: 2,
          backgroundColor: "#FFCF70",
        },
        style,
      ]}
    />
  );
};

/** Elite's fire: small and dim while not picked, full with rising embers once picked. */
const Fire = ({ picked }: { picked: boolean }) => (
  <View
    pointerEvents="none"
    style={{
      position: "absolute",
      left: 0,
      right: 0,
      bottom: HEIGHT.elite - 10,
      height: 44,
      transform: [{ scale: picked ? 1 : 0.62 }],
      transformOrigin: "50% 100%",
    }}
  >
    <Flame left="6%" width={26} height={30} ms={900} delay={0} live={picked} />
    <Flame left="30%" width={28} height={44} ms={1100} delay={200} live={picked} />
    <Flame left="56%" width={24} height={27} ms={800} delay={400} live={picked} />
    {picked &&
      [10, 30, 55, 75, 45].map((left, i) => (
        <Ember key={i} left={`${left}%`} drift={(i % 2 ? 1 : -1) * (6 + i * 2)} delay={i * 320} />
      ))}
  </View>
);

/** Advanced's twinkling spark above its picked bar. */
const Spark = () => {
  const t = usePulse(1400, true);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value * 0.8,
    transform: [{ scale: 1 - t.value * 0.4 }],
  }));
  return (
    <Animated.View style={[{ position: "absolute", top: -18, right: 4 }, style]}>
      <P className="text-[13px]" style={{ color: "#E6C8FF" }}>
        ✦
      </P>
    </Animated.View>
  );
};

/** A soft halo behind the picked bar; Expert's and Elite's breathe. */
const Glow = ({ color, breathe }: { color: string; breathe: boolean }) => {
  const t = usePulse(1600, breathe);
  const style = useAnimatedStyle(() => ({
    opacity: 0.28 + t.value * 0.22,
    transform: [{ scale: 1.06 + t.value * 0.06 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", inset: -2, borderRadius: 14, backgroundColor: color }, style]}
    />
  );
};

const Bar = ({
  level,
  count,
  picked,
  onPress,
}: {
  level: Level;
  count: number;
  picked: boolean;
  onPress: () => void;
}) => {
  const look = LOOKS[level];
  const height = HEIGHT[level];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: picked }}
      accessibilityLabel={`${level}, ${count} exercises`}
      onPress={onPress}
      className="items-center flex-1 gap-1.5"
    >
      {({ pressed }) => (
        <>
          <View style={{ width: "100%", height: height + LIP, justifyContent: "flex-end" }}>
            {picked && look.glow && (
              <Glow color={look.glow} breathe={level === "expert" || level === "elite"} />
            )}
            {level === "elite" && <Fire picked={picked} />}
            <View
              style={{
                height: height + (pressed ? LIP - 2 : LIP),
                borderRadius: 10,
                backgroundColor: picked ? look.lip : look.idleLip,
              }}
            >
              <View
                style={{
                  height,
                  borderRadius: 10,
                  overflow: "hidden",
                  alignItems: "center",
                  paddingTop: level === "elite" ? 20 : 7,
                  backgroundColor: picked ? look.fill[1] : look.idle,
                }}
              >
                <Fill look={look} picked={picked} id={`lvl-${level}`} />
                <P
                  className="text-[12px]"
                  fontFamily="Rubik-Bold"
                  style={{ color: picked ? look.text : look.idleText }}
                >
                  {count}
                </P>
              </View>
            </View>
            {picked && level === "advanced" && <Spark />}
          </View>
          <P
            className={picked ? "text-[11px] text-white" : "text-[11px] text-[#8e8e93]"}
            fontFamily={picked ? "Rubik-Bold" : "Rubik-Regular"}
          >
            {SHORT[level]}
          </P>
        </>
      )}
    </Pressable>
  );
};

/**
 * The level filter: five bars rising with difficulty, each with how many exercises it would show.
 * Tap one to pick it, tap it again for any level. Each level has its own look; Elite is on fire.
 */
export const LevelBars = ({
  value,
  counts,
  onChange,
}: {
  value: Level | null;
  counts: Map<string, number>;
  onChange: (level: Level | null) => void;
}) => (
  <View className="flex-row items-end gap-2" style={{ paddingTop: FLAME_ROOM }}>
    {LEVELS.map(level => (
      <Bar
        key={level}
        level={level}
        count={counts.get(level) ?? 0}
        picked={value === level}
        onPress={() => onChange(value === level ? null : level)}
      />
    ))}
  </View>
);

const isLevel = (level: string | null | undefined): level is Level =>
  (LEVELS as readonly string[]).includes(level ?? "");

/**
 * An exercise's level as a small tag, in the dim tint of its level bar: "INTERMEDIATE" on a step
 * in a ladder. Nothing when the exercise has no level.
 */
export const LevelTag = ({ level }: { level: string | null | undefined }) => {
  if (!isLevel(level)) return null;
  const look = LOOKS[level];
  return (
    <View className="px-1.5 py-0.5 rounded-[7px]" style={{ backgroundColor: look.idle }}>
      <P
        className="text-[11px] uppercase tracking-wide"
        fontFamily="Rubik-SemiBold"
        style={{ color: look.idleText }}
      >
        {level}
      </P>
    </View>
  );
};
