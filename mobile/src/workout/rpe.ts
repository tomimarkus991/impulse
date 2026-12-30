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
/**
 * The reps left in a set at an effort, fewest to most: 7 → [2, 3]. Null up to 4, where the scale
 * gives no count ("kept going for a long time"). The scale's sentences and What to aim for read it.
 */
export const repsLeft = (n: number): readonly [number, number] | null => {
  if (n <= 4) return null;
  if (n <= 6) return [4, 6];
  if (n === 7) return [2, 3];
  if (n === 8) return [2, 2];
  if (n === 9) return [1, 1];
  return [0, 0];
};
const span = ([lo, hi]: readonly [number, number]) => (lo === hi ? `${lo}` : `${lo}–${hi}`);
/** The reps left across a range of efforts, as the scale gives them: 6 to 8 → "2–6" */
export const repsLeftSpan = (from: number, to: number) => {
  const counts = RPE_VALUES.filter(n => n >= from && n <= to).flatMap(n => repsLeft(n) ?? []);
  return span([Math.min(...counts), Math.max(...counts)]);
};
const words = (n: number): Omit<Info, "color"> => {
  if (n <= 2) return { word: "Very easy", sentence: "Barely any effort" };
  if (n <= 4) return { word: "Easy", sentence: "You could have kept going for a long time" };
  const more = `You could have done ${span(repsLeft(n)!)} more reps`;
  if (n <= 6) return { word: "Moderate", sentence: more };
  if (n <= 8) return { word: "Hard", sentence: more };
  if (n === 9) return { word: "Very hard", sentence: "Maybe 1 more rep" };
  return { word: "Max effort", sentence: "Nothing left" };
};
export const rpeInfo = (n: number): Info => {
  const v = Math.min(10, Math.max(1, Math.round(n)));
  return { ...words(v), color: COLORS[v - 1] };
};

/** eventId → effort for the calendar cards; workouts without an answer are left out. */
export const rpeByEvent = (rows: { eventId: number; rpe: number | null }[]) =>
  new Map(rows.flatMap(r => (r.rpe == null ? [] : [[r.eventId, r.rpe] as [number, number]])));

/** "Push, 45 min" → "Push, 45 min, effort 7 of 10, Hard" when an effort was picked. */
export const withRpeLabel = (label: string, value: number | undefined) =>
  value == null ? label : `${label}, effort ${value} of 10, ${rpeInfo(value).word}`;

/** The month pill's left corner shows the effort, except on a sick or injured day. */
export const pillRpe = (icon: string | null, value: number | undefined) =>
  icon || value == null ? null : value;

/** The finish page's "What to aim for" sheet: how hard workouts should feel across the weeks */
export const RPE_AIMS = [
  {
    range: "6–8",
    value: 7,
    title: "Most workouts",
    text: `Hard, with ${repsLeftSpan(6, 8)} reps left on most sets`,
  },
  {
    range: "9",
    value: 9,
    title: "Now and then",
    text: "A test day or the last hard week before an easier one",
  },
  { range: "10", value: 10, title: "Rarely", text: "All out. Several in a row wear you down" },
  {
    range: "3–5",
    value: 5,
    title: "Easy days",
    text: "An easier week, or a tired day. Fine when it's on purpose",
  },
] as const;

/**
 * Why sets stop short of failure, from the studies (reps in reserve): each line with its source.
 * Grgic 2022 J Sport Health Sci 11(2):202–211; Robinson 2024 Sports Med 54(9), doi
 * 10.1007/s40279-024-02069-2; Morán-Navarro 2017 Eur J Appl Physiol, doi 10.1007/s00421-017-3725-7
 */
export const RESERVE_WHY = [
  {
    text: "Going to failure isn't needed to get stronger or bigger: a review of the studies found similar gains with or without it.",
    source: "Grgic et al., 2022",
  },
  {
    text: "Strength grows about the same whether sets end at 0 or a few reps left. Muscle grows a bit more closer to failure, so 1–3 left keeps most of it.",
    source: "Robinson et al., 2024",
  },
  {
    text: "Sets to failure took longer to recover from: people were still more tired 24–48 hours later, so the next workout suffers.",
    source: "Morán-Navarro et al., 2017",
  },
] as const;
