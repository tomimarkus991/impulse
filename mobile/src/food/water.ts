/** What the + button adds: one glass */
export const GLASS_ML = 250;
/** The other sizes offered on a long press: a can and a bottle */
export const OTHER_GLASSES_ML = [330, 500] as const;

const ML_PER_KG = 35;
/** The goal without a weigh-in */
const DEFAULT_GOAL_ML = 2500;

/** The day's water goal in ml: 35 ml per kg of the latest bodyweight, rounded to 0.1 L */
export const waterGoalMl = (kg: number | null): number =>
  kg == null ? DEFAULT_GOAL_ML : Math.round((kg * ML_PER_KG) / 100) * 100;

/** ml as litres, with a second decimal only when there is one ("1.25", "2.7", "0.0") */
export const litres = (ml: number) => {
  const two = (ml / 1000).toFixed(2);
  return two.endsWith("0") ? two.slice(0, -1) : two;
};

/** How full the bar is, 0 to 1; drinking past the goal keeps it full */
export const waterFill = (totalMl: number, goalMl: number) =>
  goalMl > 0 ? Math.min(1, totalMl / goalMl) : 0;
