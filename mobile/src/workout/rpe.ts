/** How hard a whole workout was, 1–10 (rate of perceived exertion), asked on the finish page. */
export const RPE_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
type Info = { word: string; sentence: string; color: string };
// Green to red; the picked number's card takes this colour (see components/workout/RpePicker)
const COLORS = [
  "#30D158",
  "#30D158",
  "#7BD148",
  "#7BD148",
  "#C9C93A",
  "#C9C93A",
  "#FF9F0A",
  "#FF7A1A",
  "#FF453A",
  "#D70015",
];
const words = (n: number): Omit<Info, "color"> => {
  if (n <= 2) return { word: "Very easy", sentence: "Barely any effort" };
  if (n <= 4) return { word: "Easy", sentence: "You could have kept going for a long time" };
  if (n <= 6) return { word: "Moderate", sentence: "You could have done 4–6 more reps" };
  if (n === 7) return { word: "Hard", sentence: "You could have done 2–3 more reps" };
  if (n === 8) return { word: "Hard", sentence: "You could have done 2 more reps" };
  if (n === 9) return { word: "Very hard", sentence: "Maybe 1 more rep" };
  return { word: "Max effort", sentence: "Nothing left" };
};
export const rpeInfo = (n: number): Info => {
  const v = Math.min(10, Math.max(1, Math.round(n)));
  return { ...words(v), color: COLORS[v - 1] };
};
