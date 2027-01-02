/** What the user eats for: the Food today card's aim chips */
export type FoodAim = "lose" | "keep" | "build";
export const FOOD_AIMS: FoodAim[] = ["lose", "keep", "build"];

const WEEK_MS = 7 * 86_400_000;
/** Maintenance from bodyweight alone: the app has no age, sex or height for Mifflin-St Jeor */
const KCAL_PER_KG = 32;
const KCAL_CHANGE: Record<FoodAim, number> = { lose: -400, keep: 0, build: 250 };
// More protein in a deficit, to keep muscle while losing fat
const PROTEIN_PER_KG: Record<FoodAim, number> = { lose: 2.0, keep: 1.8, build: 1.8 };

/**
 * The weight targets come from: the average of the last 7 days' weigh-ins, or the latest weigh-in
 * when none is that recent, to 0.1 kg (so the label shows the weight the maths used). Null with
 * no weigh-in at all.
 */
export const targetWeightKg = (
  weighIns: { kg: number; at: string }[],
  now = new Date()
): number | null => {
  if (weighIns.length === 0) return null;
  const from = now.getTime() - WEEK_MS;
  const week = weighIns.filter(w => new Date(w.at).getTime() >= from);
  const kg = week.length
    ? week.reduce((sum, w) => sum + w.kg, 0) / week.length
    : weighIns.reduce((a, b) => (b.at > a.at ? b : a)).kg;
  return Math.round(kg * 10) / 10;
};

/** The day's kcal (to the nearest 10) and protein (whole grams) for a weight and aim */
export const dailyTargets = (kg: number, aim: FoodAim) => ({
  kcal: Math.round((kg * KCAL_PER_KG + KCAL_CHANGE[aim]) / 10) * 10,
  protein: Math.round(kg * PROTEIN_PER_KG[aim]),
});

/** 2060 as "2,060", by hand so it doesn't depend on the phone's Intl support */
export const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
