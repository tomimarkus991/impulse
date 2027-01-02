import { useFocusEffect } from "expo-router";
import { format } from "date-fns";
import React, { useCallback, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { deleteFood, loadDayFood, onFoodChange } from "../../db/foodLog";
import { loadWeighIns, onMeasureChange } from "../../db/measurements";
import type { SelectFoodLog } from "../../db/types";
import { dayTotals } from "../../food/meals";
import {
  dailyTargets,
  FOOD_AIMS,
  targetWeightKg,
  thousands,
  type FoodAim,
} from "../../food/targets";
import { setFoodAim, useFoodAim } from "../../settings/foodAim";
import { FoodLogSheet } from "../food/FoodLogSheet";
import { MACROS, MEAL_CHIPS, macroText } from "../food/macros";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { RealChip } from "../ui/RealChip";
import { WaterRow } from "./WaterRow";

const MUTED = "#a1a1a6";
const [KCAL, PROTEIN, CARBS, FAT] = MACROS;
const AIM_LABEL: Record<FoodAim, string> = {
  lose: "Lose fat",
  keep: "Keep",
  build: "Build muscle",
};

/** Today's meals, reloaded on focus and whenever one is logged or deleted */
const useFoodToday = () => {
  // Read on the first render too (the read is synchronous), so the card never flashes empty
  const [meals, setMeals] = useState<SelectFoodLog[]>(() => loadDayFood());
  useFocusEffect(
    useCallback(() => {
      const load = () => setMeals(loadDayFood());
      load();
      const off = onFoodChange(load);
      return () => {
        off();
      };
    }, [])
  );
  return meals;
};

/** The weight the targets come from, reloaded on focus and on a new weigh-in */
const useTargetWeight = () => {
  // Synchronous like the meals, so the targets are there on the first render
  const [kg, setKg] = useState(() => targetWeightKg(loadWeighIns()));
  useFocusEffect(
    useCallback(() => {
      const load = () => setKg(targetWeightKg(loadWeighIns()));
      load();
      const off = onMeasureChange(load);
      return () => {
        off();
      };
    }, [])
  );
  return kg;
};

/** "700 / 2,060 kcal" over a thin bar that fills towards the target */
const TargetStat = ({
  value,
  target,
  unit,
  color,
}: {
  value: number;
  target: number;
  unit: string;
  color: string;
}) => (
  <View className="flex-1 gap-1.5">
    <View className="flex-row flex-wrap items-baseline">
      <P className="text-[20px]" fontFamily="Rubik-SemiBold" style={{ color }}>
        {thousands(value)}
      </P>
      <P className="text-[12.5px]" style={{ color: MUTED }}>
        {` / ${thousands(target)} ${unit}`}
      </P>
    </View>
    <View className="h-1.5 rounded-[3px] bg-[#3a3a39] overflow-hidden">
      <View
        className="h-full rounded-[3px]"
        style={{
          width: `${target > 0 ? Math.min(1, value / target) * 100 : 0}%`,
          backgroundColor: color,
        }}
      />
    </View>
  </View>
);

/**
 * Food today, under the bodyweight row (roadmap 10 v1): the day's kcal, protein, carbs and fat,
 * and Log food, then today's water. With a weigh-in, kcal and protein show against the day's
 * targets (food/targets). Tapping the card lists today's meals, tap one to fix it or delete it,
 * and the aim chips that set the targets.
 */
export const FoodTodayCard = ({
  waterHint,
}: {
  /** The water row's long-press coach mark, hosted by the Progress screen */
  waterHint?: React.ComponentProps<typeof WaterRow>["hint"];
}) => {
  const meals = useFoodToday();
  const [open, setOpen] = useState(false);
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState<SelectFoodLog | null>(null);
  const totals = dayTotals(meals);
  const kg = useTargetWeight();
  const aim = useFoodAim();
  const targets = kg == null ? null : dailyTargets(kg, aim);
  const title = meals.length
    ? `Food today · ${meals.length} ${meals.length === 1 ? "meal" : "meals"}`
    : "Food today";

  const askDelete = (m: SelectFoodLog) =>
    Alert.alert(`Delete ${m.description}?`, undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteFood(m.id) },
    ]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={open ? "Hide today's meals" : "Show today's meals"}
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen(o => !o)}
      className="rounded-[18px] bg-[#222221] py-3 px-3.5 gap-2.5 active:opacity-80"
    >
      {targets ? (
        <View className="gap-2">
          <View className="flex-row items-center gap-2.5">
            <P className="flex-1 text-[12.5px]" style={{ color: MUTED }}>
              {title}
            </P>
            <RealButton size="pillSm" title="Log food" onPress={() => setLogging(true)} />
          </View>
          <View className="flex-row gap-4">
            <TargetStat value={totals.kcal} target={targets.kcal} unit="kcal" color={KCAL.color} />
            <TargetStat
              value={totals.protein}
              target={targets.protein}
              unit="g protein"
              color={PROTEIN.color}
            />
          </View>
          {meals.length > 0 && (
            <P className="text-[12.5px]">
              <P className="text-[12.5px]" style={{ color: CARBS.color }}>
                {`${macroText(totals.carbs)}g carbs`}
              </P>
              <P className="text-[12.5px]" style={{ color: MUTED }}>
                {" · "}
              </P>
              <P className="text-[12.5px]" style={{ color: FAT.color }}>
                {`${macroText(totals.fat)}g fat`}
              </P>
            </P>
          )}
        </View>
      ) : (
        <View className="flex-row items-center gap-2.5">
          <View className="flex-1 gap-1">
            <P className="text-[12.5px]" style={{ color: MUTED }}>
              {title}
            </P>
            {meals.length ? (
              <View className="flex-row flex-wrap items-baseline gap-x-3 gap-y-0.5">
                {MACROS.map(m => (
                  <View key={m.key} className="flex-row items-baseline gap-1">
                    <P
                      className={m.key === "kcal" ? "text-[22px]" : "text-[16px]"}
                      fontFamily="Rubik-SemiBold"
                      style={{ color: m.color }}
                    >
                      {`${macroText(totals[m.key])}${m.unit}`}
                    </P>
                    <P className="text-[12.5px]" style={{ color: MUTED }}>
                      {m.label}
                    </P>
                  </View>
                ))}
              </View>
            ) : (
              <P className="text-[15px]" style={{ color: MUTED }}>
                Nothing logged yet
              </P>
            )}
          </View>
          <RealButton size="pillSm" title="Log food" onPress={() => setLogging(true)} />
        </View>
      )}
      <WaterRow onToggleCard={() => setOpen(o => !o)} hint={waterHint} />

      {open && meals.length > 0 && (
        <View className="gap-1.5">
          {meals.map(m => {
            const chip = MEAL_CHIPS.find(c => c.meal === m.meal);
            return (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${m.description}`}
                onPress={() => setEditing(m)}
                className="flex-row items-center gap-2.5 rounded-[12px] bg-[#2c2c2b] py-2 pl-3 pr-1.5 active:opacity-70"
              >
                {chip && <Icon name={chip.icon} size={20} />}
                <View className="flex-1">
                  <P className="text-[15px]" numberOfLines={1}>
                    {m.description}
                  </P>
                  <P className="text-[12.5px]" style={{ color: MUTED }}>
                    {`${chip?.label ?? "Meal"} · ${format(new Date(m.at), "HH:mm")} · ${macroText(m.kcal)} kcal · ${macroText(m.protein)} g protein`}
                  </P>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${m.description}`}
                  hitSlop={6}
                  onPress={() => askDelete(m)}
                  className="p-2 active:opacity-60"
                >
                  <Icon name="trash" size={20} />
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      )}
      {open && (
        <View className="gap-2">
          <P className="text-[12.5px]" style={{ color: MUTED }}>
            {kg == null ? "Weigh in to see targets" : `Your aim · targets from ${macroText(kg)} kg`}
          </P>
          {/* Each chip takes its own tap, so picking an aim leaves the card open */}
          <View className="flex-row gap-2">
            {FOOD_AIMS.map(a => (
              <RealChip
                key={a}
                fill
                label={AIM_LABEL[a]}
                selected={aim === a}
                onPress={() => setFoodAim(a)}
              />
            ))}
          </View>
        </View>
      )}
      {logging && <FoodLogSheet onClose={() => setLogging(false)} />}
      {editing && <FoodLogSheet editing={editing} onClose={() => setEditing(null)} />}
    </Pressable>
  );
};
