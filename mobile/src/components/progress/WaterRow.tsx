import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { loadLatestWeighIn, onMeasureChange } from "../../db/measurements";
import { addWater, loadDayWater, onWaterChange, undoLastWater } from "../../db/waterLog";
import { GLASS_ML, litres, OTHER_GLASSES_ML, waterFill, waterGoalMl } from "../../food/water";
import { P } from "../P";
import { AskSheet } from "../ui/AskSheet";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";

const MUTED = "#a1a1a6";
const LIGHT_BLUE = "#64D2FF";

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
export const WaterRow = ({ onToggleCard }: { onToggleCard: () => void }) => {
  const { totalMl, goalMl, hasGlass } = useWaterToday();
  const [asking, setAsking] = useState(false);
  const fill = waterFill(totalMl, goalMl);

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
        onLongPress={() => setAsking(true)}
        className="flex-row items-center gap-2.5"
      >
        <Icon name="water" size={24} />
        <View className="flex-1 gap-1.5">
          <View className="flex-row items-baseline gap-1">
            <P className="text-[16px]" fontFamily="Rubik-SemiBold" style={{ color: LIGHT_BLUE }}>
              {litres(totalMl)}
            </P>
            <P className="text-[12.5px]" style={{ color: MUTED }}>
              {`/ ${litres(goalMl)} L water`}
            </P>
          </View>
          <View className="h-2 rounded-[4px] bg-[#3a3a39] overflow-hidden">
            <LinearGradient
              colors={["#0A84FF", LIGHT_BLUE]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ width: `${fill * 100}%`, height: "100%", borderRadius: 4 }}
            />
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
