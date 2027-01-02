/** What the + button adds: one glass */
export const GLASS_ML = 250;
/** What the long-press sheet's typed amount may be, in ml */
const TYPED_MIN_ML = 10;
const TYPED_MAX_ML = 2000;
/** What a typed daily goal may be, in ml */
const GOAL_MIN_ML = 500;
const GOAL_MAX_ML = 10_000;

const ML_PER_KG = 35;
/** The goal without a weigh-in */
const DEFAULT_GOAL_ML = 2500;

/** The day's water goal in ml: 35 ml per kg of the latest bodyweight, rounded to 0.1 L */
export const waterGoalMl = (kg: number | null): number =>
  kg == null ? DEFAULT_GOAL_ML : Math.round((kg * ML_PER_KG) / 100) * 100;

/** A typed amount in ml, or null when it is empty or outside 10 to 2000 ml (Add stays off) */
export const typedMl = (text: string): number | null => {
  const n = Number(text.trim());
  return text.trim() && Number.isInteger(n) && n >= TYPED_MIN_ML && n <= TYPED_MAX_ML ? n : null;
};

/** A typed goal in litres ("2.5" or "2,5") as ml to 0.1 L, or null outside 0.5 to 10 L */
export const typedGoalMl = (text: string): number | null => {
  const t = text.trim().replace(",", ".");
  const ml = Math.round(Number(t) * 10) * 100;
  return t && Number.isFinite(ml) && ml >= GOAL_MIN_ML && ml <= GOAL_MAX_ML ? ml : null;
};

/** Where the goal from weight comes from, under the sheet's goal box */
export const goalSource = (kg: number | null) =>
  kg == null
    ? `${litres(DEFAULT_GOAL_ML)} L until you weigh in, then ${ML_PER_KG} ml per kg`
    : `${ML_PER_KG} ml per kg of your ${Math.round(kg * 10) / 10} kg weigh-in`;

/** ml as litres, with a second decimal only when there is one ("1.25", "2.7", "0.0") */
export const litres = (ml: number) => {
  const two = (ml / 1000).toFixed(2);
  return two.endsWith("0") ? two.slice(0, -1) : two;
};

/** How full the bar is, 0 to 1; drinking past the goal keeps it full */
export const waterFill = (totalMl: number, goalMl: number) =>
  goalMl > 0 ? Math.min(1, totalMl / goalMl) : 0;
