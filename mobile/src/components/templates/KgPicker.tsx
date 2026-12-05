import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Svg, { G, Path, Rect } from "react-native-svg";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";
import type { LoadStyle } from "../../db/types";
import {
  kgFromSlider,
  KG_MAX,
  KG_STEP,
  KG_STEPS,
  platesFor,
  sliderFromKg,
  stepKg,
  type Plate,
} from "../../workout/plates";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { toNumber } from "../ui/Field";
import { useStepNudge } from "../ui/RollingNumber";
import { StepButton } from "../ui/StepButton";
import { StepChips } from "../ui/StepChips";
import { useKeyboardHide } from "../ui/useKeyboardHide";

// Competition colours, each plate a little smaller than the one before
const PLATE_LOOK: Record<Plate, { color: string; height: number; width: number }> = {
  20: { color: "#2F6BFF", height: 84, width: 14 },
  15: { color: "#F5C518", height: 74, width: 13 },
  10: { color: "#34C759", height: 64, width: 12 },
  5: { color: "#E5E5E7", height: 48, width: 10 },
  2.5: { color: "#FF453A", height: 38, width: 8 },
  1.25: { color: "#8e8e93", height: 30, width: 7 },
};

const ROD = "#5a5a5c";

/**
 * The plates on one side of a barbell, or (a belt, dumbbell or machine) the whole kg on a short
 * pin; only for show.
 */
export const PlateStack = ({
  kg,
  onBar,
  scale,
}: {
  kg: number | null;
  /** A barbell exercise: its kg includes the 20 kg bar (see usesBar) */
  onBar: boolean;
  scale: number;
}) => {
  const plates = platesFor(kg, onBar);
  const barbell = onBar;
  return (
    <View
      className="flex-row items-center justify-center"
      style={{ height: 84 * scale + 4 }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* The bar's middle, or the belt's chain */}
      <View
        style={{
          width: (barbell ? 64 : 22) * scale,
          height: (barbell ? 6 : 3) * scale,
          backgroundColor: ROD,
          borderRadius: 2,
        }}
      />
      {barbell && (
        <View
          style={{ width: 6 * scale, height: 22 * scale, backgroundColor: ROD, borderRadius: 2 }}
        />
      )}
      {/* Plates pop on and off; reanimated skips this when reduce motion is on */}
      {plates.map((plate, i) => {
        const look = PLATE_LOOK[plate];
        return (
          <Animated.View
            key={`${i}-${plate}`}
            entering={ZoomIn.duration(160)}
            exiting={ZoomOut.duration(120)}
            style={{
              width: look.width * scale,
              height: look.height * scale,
              backgroundColor: look.color,
              borderRadius: 3,
              marginLeft: 2,
            }}
          />
        );
      })}
      {/* The sleeve past the last plate */}
      <View
        style={{
          width: (plates.length ? 14 : 40) * scale,
          height: 6 * scale,
          backgroundColor: ROD,
          borderRadius: 2,
          marginLeft: 2,
        }}
      />
    </View>
  );
};

const THUMB = 26;
const TRACK_HEIGHT = 40;

/** 0 to the top kg; drag or tap along it, 1 kg at a time up to 10 kg and 2 kg above. */
export const KgSlider = ({
  kg,
  style,
  onSlide,
  onRelease = () => {},
  color,
}: {
  kg: number | null;
  style: LoadStyle;
  /** Only when the kg under the finger changes */
  onSlide: (kg: number | null) => void;
  onRelease?: () => void;
  /** The filled part; the theme's primary unless given */
  color?: string;
}) => {
  const width = useSharedValue(0);
  const position = useSharedValue(sliderFromKg(kg, style));
  useEffect(() => {
    position.value = withTiming(sliderFromKg(kg, style), { duration: 80 });
  }, [kg, style]);

  const last = useRef(kg);
  last.current = kg;
  const slideTo = (fraction: number) => {
    const next = kgFromSlider(fraction, style);
    if (next === last.current) return;
    last.current = next;
    onSlide(next);
  };
  const at = (x: number) => {
    "worklet";
    return width.value > 0 ? Math.min(1, Math.max(0, x / width.value)) : 0;
  };
  // Sideways only, so the page still scrolls when a swipe starts on the slider
  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onStart(e => runOnJS(slideTo)(at(e.x)))
    .onUpdate(e => runOnJS(slideTo)(at(e.x)))
    .onEnd(() => runOnJS(onRelease)());
  const tap = Gesture.Tap().onEnd(e => {
    runOnJS(slideTo)(at(e.x));
    runOnJS(onRelease)();
  });

  const fill = useAnimatedStyle(() => ({ width: position.value * width.value }));
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value * width.value - THUMB / 2 }],
  }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel="Kg"
        accessibilityValue={{ min: 0, max: KG_MAX[style], now: kg ?? 0 }}
        className="justify-center"
        style={{ height: TRACK_HEIGHT, marginHorizontal: THUMB / 2 }}
        onLayout={e => {
          width.value = e.nativeEvent.layout.width;
          position.value = sliderFromKg(kg, style);
        }}
      >
        <View className="h-1.5 rounded-full bg-[#3a3a39]" />
        <Animated.View
          className="absolute h-1.5 rounded-full bg-primary"
          style={[fill, color ? { backgroundColor: color } : null]}
        />
        <Animated.View
          className="absolute rounded-full bg-white"
          style={[{ width: THUMB, height: THUMB, top: (TRACK_HEIGHT - THUMB) / 2 }, thumb]}
        />
      </View>
    </GestureDetector>
  );
};

const SAVE_AFTER_MS = 400;

/** The step chips for a routine's kg. */
export const KgStepChips = ({
  value,
  onChange,
}: {
  value: number;
  onChange: (step: number) => void;
}) => (
  <StepChips
    steps={KG_STEPS}
    value={value}
    label={n => `${n} kg`}
    color="#64D2FF"
    onChange={onChange}
  />
);

/**
 * A small blue pressable key with a pen on it, under a number, so it reads as one you can tap and
 * type.
 */
export const EditPen = ({ size = 19 }: { size?: number }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
  >
    <Rect x={2} y={3.5} width={20} height={19} rx={5} fill="#0062CC" />
    <Rect x={2} y={1.5} width={20} height={18.5} rx={5} fill="#0A84FF" />
    <G transform="rotate(-45 12 10.75)">
      <Path d="M8.2 8.5L5.5 10Q4.8 10.75 5.5 11.5L8.2 13Z" fill="#FFFFFF" />
      <Rect x={9.2} y={8.5} width={6.4} height={4.5} rx={0.9} fill="#FFFFFF" />
      <Rect x={16.6} y={8.5} width={2.6} height={4.5} rx={1.1} fill="#FFFFFF" />
    </G>
  </Svg>
);

/**
 * A routine's kg: the plates it takes (for show), − / + by the picked step (hold to repeat), the
 * number (tap to type an exact kg) and a slider. Saves once the steps and slides stop, not on
 * every step, and a typed kg when the keyboard closes.
 */
export const KgPicker = ({
  value,
  style,
  onBar,
  onChange,
  compact = false,
  step: sharedStep,
}: {
  value: number | null;
  style: LoadStyle;
  /** A barbell exercise: the plates leave out the bar (see usesBar) */
  onBar: boolean;
  onChange: (kg: number | null) => void;
  /** Smaller plates and number, for a row per set */
  compact?: boolean;
  /** A step picked outside (one chip row for every set); otherwise it shows its own chips */
  step?: number;
}) => {
  const [kg, setKg] = useState(value);
  const [typing, setTyping] = useState(false);
  const [ownStep, setOwnStep] = useState<number>(KG_STEP);
  const step = sharedStep ?? ownStep;
  const typed = useRef("");
  const saved = useRef(value);
  const latest = useRef(kg);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const change = useRef(onChange);
  change.current = onChange;
  const { style: nudgeStyle, nudge } = useStepNudge(6);

  // Follows a kg saved from elsewhere (switching All sets / Each set)
  useEffect(() => {
    if (value !== saved.current) {
      saved.current = value;
      latest.current = value;
      setKg(value);
    }
  }, [value]);

  const save = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (latest.current !== saved.current) {
      saved.current = latest.current;
      change.current(latest.current);
    }
  };
  const saveSoon = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_AFTER_MS);
  };
  // Closing the card mid-step still saves
  useEffect(() => () => save(), []);

  const set = (next: number | null) => {
    if (next === latest.current) return;
    latest.current = next;
    setKg(next);
    Haptics.selectionAsync().catch(() => {});
  };
  const stepBy = (dir: 1 | -1) => {
    nudge(dir);
    set(stepKg(latest.current, dir, style, step));
    saveSoon();
  };
  const startTyping = () => {
    typed.current = kg?.toString() ?? "";
    setTyping(true);
  };
  const finishTyping = () => {
    const n = toNumber(typed.current);
    setTyping(false);
    set(n && n > 0 ? n : null);
    save();
  };
  // Closing the keyboard is done typing too, not a cancel
  useKeyboardHide(typing, finishTyping);

  const scale = compact ? 0.62 : 1;
  const numberSize = compact ? 22 : 32;
  const buttonSize = compact ? 36 : 44;
  const plus = style === "bodyweight" ? "+" : "";

  return (
    <View className="gap-1">
      <PlateStack kg={kg} onBar={onBar} scale={scale} />
      <View className="flex-row items-center gap-3">
        <StepButton
          icon="remove"
          label={`${step} kg less`}
          onStep={() => stepBy(-1)}
          size={buttonSize}
          disabled={kg == null}
        />
        {/* Only the number and pen open typing, so a slightly-off tap on − / + doesn't */}
        <View className="items-center flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${kg ?? 0} kg, tap to type`}
            onPress={() => !typing && startTyping()}
            className="items-center"
          >
            {typing ? (
              <TextInput
                autoFocus
                accessibilityLabel="Kg"
                keyboardType="decimal-pad"
                defaultValue={kg?.toString() ?? ""}
                placeholder="0"
                placeholderTextColor="#6b6b6e"
                selectTextOnFocus
                onChangeText={t => (typed.current = t)}
                onEndEditing={finishTyping}
                className="text-center text-white"
                style={[
                  inputTextStyle,
                  { fontFamily: "Rubik-SemiBold", fontSize: numberSize, minWidth: 100 },
                ]}
              />
            ) : (
              <Animated.View style={nudgeStyle}>
                <P
                  style={{
                    fontSize: numberSize,
                    lineHeight: numberSize * 1.3,
                    color: kg == null ? "#6b6b70" : "#fff",
                  }}
                  fontFamily="Rubik-SemiBold"
                >
                  {kg == null ? "0" : `${plus}${kg}`}
                  <P className="text-[#a1a1a6]" style={{ fontSize: numberSize * 0.5 }}>
                    {" kg"}
                  </P>
                </P>
              </Animated.View>
            )}
            <EditPen />
          </Pressable>
        </View>
        <StepButton
          icon="add"
          label={`${step} kg more`}
          onStep={() => stepBy(1)}
          size={buttonSize}
          disabled={kg != null && kg >= KG_MAX[style]}
        />
      </View>
      <KgSlider kg={kg} style={style} onSlide={set} onRelease={save} />
      {sharedStep == null && <KgStepChips value={ownStep} onChange={setOwnStep} />}
    </View>
  );
};
