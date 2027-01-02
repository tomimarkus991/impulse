import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { loadLatestWeighIn, onMeasureChange } from "../../db/measurements";
import { addWater, loadDayWater, onWaterChange, undoLastWater } from "../../db/waterLog";
import { GLASS_ML, litres, OTHER_GLASSES_ML, waterFill, waterGoalMl } from "../../food/water";
import type { HintRef } from "../hints/hintController";
import { P } from "../P";
import { AskSheet } from "../ui/AskSheet";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";

const MUTED = "#a1a1a6";
const LIGHT_BLUE = "#64D2FF";
const ICON = 24;
/** The drop's fall from the icon, then the bar filling and the number counting up as it lands */
const FALL_MS = 260;
const FILL_MS = 340;
const Bar = Animated.createAnimatedComponent(LinearGradient);

/**
 * The add effect: a drop falls out of the icon, the bar fills with a splash where the water lands,
 * and the number counts up with a pop. Taking water away only runs the bar and number back, and
 * Reduce Motion jumps straight to the new amount.
 */
const useWaterMotion = (totalMl: number, fill: number) => {
  const reduceMotion = useReducedMotion();
  const ml = useSharedValue(totalMl);
  const bar = useSharedValue(fill);
  const drop = useSharedValue(0);
  const splash = useSharedValue(0);
  const pop = useSharedValue(1);
  const [shown, setShown] = useState(totalMl);
  const last = useRef(totalMl);

  useEffect(() => {
    const before = last.current;
    last.current = totalMl;
    if (before === totalMl) return;
    if (reduceMotion) {
      ml.value = totalMl;
      bar.value = fill;
      return;
    }
    const ease = Easing.out(Easing.cubic);
    if (totalMl < before) {
      ml.value = withTiming(totalMl, { duration: FILL_MS, easing: ease });
      bar.value = withTiming(fill, { duration: FILL_MS, easing: ease });
      return;
    }
    drop.value = 0;
    drop.value = withTiming(1, { duration: FALL_MS, easing: Easing.in(Easing.quad) });
    ml.value = withDelay(FALL_MS, withTiming(totalMl, { duration: FILL_MS, easing: ease }));
    bar.value = withDelay(FALL_MS, withTiming(fill, { duration: FILL_MS, easing: ease }));
    splash.value = 0;
    splash.value = withDelay(FALL_MS, withTiming(1, { duration: 420, easing: ease }));
    pop.value = withDelay(
      FALL_MS,
      withSequence(withTiming(1.25, { duration: 120 }), withTiming(1, { duration: 220 }))
    );
  }, [totalMl, fill, reduceMotion, ml, bar, drop, splash, pop]);

  // The number follows the count in 10 ml steps, so it doesn't re-render every frame
  useAnimatedReaction(
    () => Math.round(ml.value / 10) * 10,
    (now, before) => {
      if (now !== before) runOnJS(setShown)(now);
    }
  );

  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));
  const numberStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  // Falls from the drop's bottom towards the bar's line, shrinking as it goes
  const dropStyle = useAnimatedStyle(() => ({
    opacity: drop.value > 0 && drop.value < 1 ? 1 : 0,
    transform: [{ translateY: drop.value * 16 }, { scale: 1 - drop.value * 0.3 }],
  }));
  // A ring spreading sideways from where the bar ends
  const splashStyle = useAnimatedStyle(() => ({
    left: `${bar.value * 100}%`,
    opacity: splash.value > 0 && splash.value < 1 ? 0.9 * (1 - splash.value) : 0,
    transform: [{ scaleX: 0.5 + splash.value * 2.5 }, { scaleY: 0.6 + splash.value * 0.6 }],
  }));
  return { shown, barStyle, numberStyle, dropStyle, splashStyle };
};

type WaterToday = { totalMl: number; goalMl: number; hasGlass: boolean };

const load = (): WaterToday => {
  const { entries, totalMl } = loadDayWater();
  return {
    totalMl,
    goalMl: waterGoalMl(loadLatestWeighIn()?.kg ?? null),
    hasGlass: entries.length > 0,
  };
};

/** Today's water and goal, reloaded on focus, on a drink and on a new weigh-in */
const useWaterToday = () => {
  // Read on the first render too (the reads are synchronous), so the row never flashes empty
  const [water, setWater] = useState<WaterToday>(() => load());
  useFocusEffect(
    useCallback(() => {
      const reload = () => setWater(load());
      reload();
      const offWater = onWaterChange(reload);
      const offMeasure = onMeasureChange(reload);
      return () => {
        offWater();
        offMeasure();
      };
    }, [])
  );
  return water;
};

/**
 * The Food today card's water row: today's litres against a goal from bodyweight, and + 250 ml.
 * A long press offers a can or a bottle, and takes back the last glass.
 */
export const WaterRow = ({
  onToggleCard,
  hint,
}: {
  onToggleCard: () => void;
  /** The long-press coach mark: its target, whether there is a glass yet, and closing it */
  hint?: {
    targetRef: HintRef;
    onHasGlass: (has: boolean) => void;
    onHold: () => void;
  };
}) => {
  const { totalMl, goalMl, hasGlass } = useWaterToday();
  const [asking, setAsking] = useState(false);
  const fill = waterFill(totalMl, goalMl);
  const { shown, barStyle, numberStyle, dropStyle, splashStyle } = useWaterMotion(totalMl, fill);
  const onHasGlass = hint?.onHasGlass;
  useEffect(() => onHasGlass?.(hasGlass), [onHasGlass, hasGlass]);

  const pick = (action: () => void) => {
    setAsking(false);
    action();
  };

  return (
    <View className="gap-2.5">
      <View className="h-px bg-[#3a3a39]" />
      {/* The row takes the touch from the card, so a tap still opens or closes the meals */}
      <Pressable
        accessibilityLabel={`${litres(totalMl)} of ${litres(goalMl)} litres of water today`}
        accessibilityHint="Long press for other amounts"
        onPress={onToggleCard}
        onLongPress={() => {
          hint?.onHold();
          setAsking(true);
        }}
        className="flex-row items-center gap-2.5"
      >
        <View
          ref={hint?.targetRef}
          collapsable={false}
          className="flex-row items-center flex-1 gap-2.5"
        >
          <View style={{ width: ICON, height: ICON }}>
            <Icon name="water" size={ICON} />
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: "absolute",
                  left: ICON / 2 - 3,
                  top: ICON - 6,
                  width: 6,
                  height: 8,
                  borderRadius: 3,
                  backgroundColor: LIGHT_BLUE,
                },
                dropStyle,
              ]}
            />
          </View>
          <View className="flex-1 gap-1.5">
            <View className="flex-row items-baseline gap-1">
              <Animated.View style={numberStyle}>
                <P
                  className="text-[16px]"
                  fontFamily="Rubik-SemiBold"
                  style={{ color: LIGHT_BLUE }}
                >
                  {litres(shown)}
                </P>
              </Animated.View>
              <P className="text-[12.5px]" style={{ color: MUTED }}>
                {`/ ${litres(goalMl)} L water`}
              </P>
            </View>
            <View>
              <View className="h-2 rounded-[4px] bg-[#3a3a39] overflow-hidden">
                <Bar
                  colors={["#0A84FF", LIGHT_BLUE]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[{ height: "100%", borderRadius: 4 }, barStyle]}
                />
              </View>
              {/* Outside the clipped track, so the splash can spill over its edges */}
              <Animated.View
                pointerEvents="none"
                style={[
                  {
                    position: "absolute",
                    top: -4,
                    width: 8,
                    height: 16,
                    marginLeft: -4,
                    borderRadius: 8,
                    borderWidth: 2,
                    borderColor: LIGHT_BLUE,
                  },
                  splashStyle,
                ]}
              />
            </View>
          </View>
        </View>
        <RealButton
          size="pillSm"
          variant="neutral"
          accessibilityLabel={`Add ${GLASS_ML} ml of water`}
          onPress={() => addWater(GLASS_ML)}
        >
          <P className="text-[15px]" fontFamily="Rubik-SemiBold" style={{ color: LIGHT_BLUE }}>
            {`+ ${GLASS_ML} ml`}
          </P>
        </RealButton>
      </Pressable>
      {asking && (
        <AskSheet
          title="Water"
          body={`${litres(totalMl)} of ${litres(goalMl)} L today`}
          onCancel={() => setAsking(false)}
        >
          {hasGlass && (
            <RealButton
              variant="neutral"
              title="Undo last glass"
              onPress={() => pick(() => undoLastWater())}
            />
          )}
          {OTHER_GLASSES_ML.map(ml => (
            <RealButton
              key={ml}
              variant="neutral"
              title={`${ml} ml`}
              onPress={() => pick(() => addWater(ml))}
            />
          ))}
          <RealButton variant="neutral" title="Cancel" onPress={() => setAsking(false)} />
        </AskSheet>
      )}
    </View>
  );
};
