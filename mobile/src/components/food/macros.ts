import type { Macros, Meal } from "../../food/meals";
import type { IconName } from "../ui/Icon";

/** Each number's colour, icon and label, in the order they show */
export const MACROS: {
  key: keyof Macros;
  label: string;
  unit: string;
  color: string;
  icon: IconName;
}[] = [
  { key: "kcal", label: "kcal", unit: "", color: "#FF9F0A", icon: "flame" },
  { key: "protein", label: "protein", unit: "g", color: "#FF375F", icon: "protein" },
  { key: "carbs", label: "carbs", unit: "g", color: "#64D2FF", icon: "carbs" },
  { key: "fat", label: "fat", unit: "g", color: "#FFD60A", icon: "fat" },
];

export const MEAL_CHIPS: { meal: Meal; label: string; icon: IconName }[] = [
  { meal: "breakfast", label: "Breakfast", icon: "sunrise" },
  { meal: "lunch", label: "Lunch", icon: "sun" },
  { meal: "dinner", label: "Dinner", icon: "moon" },
  { meal: "snack", label: "Snack", icon: "apple" },
];

/** 640, 12.5, 30 (no ".0") */
export const macroText = (n: number) => String(Math.round(n * 10) / 10);
