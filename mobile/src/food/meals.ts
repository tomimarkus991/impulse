export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];

export const FOOD_SOURCES = ["chatgpt", "gemini", "claude", "manual"] as const;
export type FoodSource = (typeof FOOD_SOURCES)[number];

export type Macros = { kcal: number; protein: number; carbs: number; fat: number };

/** The meal a log defaults to by the time of day: a snack between meals and at night */
export const mealAt = (date: Date): Meal => {
  const h = date.getHours();
  if (h >= 5 && h < 11) return "breakfast";
  if (h >= 11 && h < 15) return "lunch";
  if (h >= 17 && h < 22) return "dinner";
  return "snack";
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The day's totals; macros to one decimal, so 20.5 + 10.2 stays 30.7 */
export const dayTotals = (meals: Macros[]): Macros =>
  meals.reduce(
    (t, m) => ({
      kcal: t.kcal + m.kcal,
      protein: round1(t.protein + m.protein),
      carbs: round1(t.carbs + m.carbs),
      fat: round1(t.fat + m.fat),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );
