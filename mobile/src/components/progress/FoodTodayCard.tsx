import { useFocusEffect } from "expo-router";
import { format } from "date-fns";
import React, { useCallback, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { deleteFood, loadDayFood, onFoodChange } from "../../db/foodLog";
import type { SelectFoodLog } from "../../db/types";
import { dayTotals } from "../../food/meals";
import { FoodLogSheet } from "../food/FoodLogSheet";
import { MACROS, MEAL_CHIPS, macroText } from "../food/macros";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { WaterRow } from "./WaterRow";

const MUTED = "#a1a1a6";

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

/**
 * Food today, under the bodyweight row (roadmap 10 v1): the day's kcal, protein, carbs and fat,
 * and Log food, then today's water. Tapping the card lists today's meals; tap one to fix it, or
 * delete it.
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
      <View className="flex-row items-center gap-2.5">
        <View className="flex-1 gap-1">
          <P className="text-[12.5px]" style={{ color: MUTED }}>
            {meals.length
              ? `Food today · ${meals.length} ${meals.length === 1 ? "meal" : "meals"}`
              : "Food today"}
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
      {logging && <FoodLogSheet onClose={() => setLogging(false)} />}
      {editing && <FoodLogSheet editing={editing} onClose={() => setEditing(null)} />}
    </Pressable>
  );
};
