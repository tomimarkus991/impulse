/**
 * Exercise settings (spec 26): up to 2 per exercise, a number (a belt notch) or an ordered list
 * (Bench → Chair → Step → Floor, easiest first). A set keeps a value for each, by setting id: a
 * number, or an option id. Ids never change, so renaming or reordering keeps old sets' meaning.
 */
export type NumberSetting = {
  id: string;
  name: string;
  type: "number";
  unit: string;
  step: number;
  harder: "higher" | "lower";
};
export type ListSetting = {
  id: string;
  name: string;
  type: "list";
  /** Easiest first */
  options: { id: string; name: string }[];
};
export type ExerciseSetting = NumberSetting | ListSetting;
export type SettingValue = number | string;
export type SetSettings = Record<string, SettingValue>;

export const MAX_SETTINGS = 2;

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const named = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

const parseOne = (v: unknown): ExerciseSetting | null => {
  if (!isObj(v) || !named(v.id) || !named(v.name)) return null;
  if (v.type === "number") {
    if (typeof v.step !== "number" || !(v.step > 0)) return null;
    return {
      id: v.id,
      name: v.name,
      type: "number",
      unit: typeof v.unit === "string" ? v.unit : "",
      step: v.step,
      harder: v.harder === "lower" ? "lower" : "higher",
    };
  }
  if (v.type === "list" && Array.isArray(v.options)) {
    const options = v.options.flatMap(o =>
      isObj(o) && named(o.id) && named(o.name) ? [{ id: o.id, name: o.name }] : []
    );
    return options.length >= 2 ? { id: v.id, name: v.name, type: "list", options } : null;
  }
  return null;
};

/** `exercise.settings`: null for null or unreadable text (use the library's); [] means none. */
export const parseExerciseSettings = (text: string | null): ExerciseSetting[] | null => {
  if (text == null) return null;
  try {
    const list: unknown = JSON.parse(text);
    if (!Array.isArray(list)) return null;
    return list
      .map(parseOne)
      .filter((s): s is ExerciseSetting => s != null)
      .slice(0, MAX_SETTINGS);
  } catch {
    return null;
  }
};

/** `workout_set.settings`: the numbers and option ids; null when there are none. */
export const parseSetSettings = (text: string | null | undefined): SetSettings | null => {
  if (!text) return null;
  try {
    const v: unknown = JSON.parse(text);
    if (!isObj(v)) return null;
    const out: SetSettings = {};
    for (const [k, x] of Object.entries(v))
      if ((typeof x === "number" && Number.isFinite(x)) || typeof x === "string") out[k] = x;
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
};

/** Only the values of the settings the exercise has now: a removed setting's value isn't carried on. */
export const currentValues = (settings: ExerciseSetting[], values: SetSettings | undefined) =>
  values && Object.fromEntries(Object.entries(values).filter(([id]) => settings.some(s => s.id === id)));

export const serializeSetSettings = (v: SetSettings | null | undefined) =>
  v && Object.keys(v).length ? JSON.stringify(v) : null;

/** How hard a value is, higher is harder; null when missing, or its setting or option is gone. */
export const settingRank = (s: ExerciseSetting, v: SettingValue | undefined): number | null => {
  if (s.type === "number")
    return typeof v === "number" && Number.isFinite(v) ? (s.harder === "higher" ? v : -v) : null;
  if (typeof v !== "string") return null;
  const i = s.options.findIndex(o => o.id === v);
  return i < 0 ? null : i;
};

export const hasAnyValue = (values: SetSettings | null | undefined, settings: ExerciseSetting[]) =>
  settings.some(s => settingRank(s, values?.[s.id]) != null);

/** A set to compare: its values and its reps or seconds (`work`). */
export type Ranked = { values: SetSettings | null | undefined; work: number | null };

const byNullable = (a: number | null, b: number | null) =>
  a == null ? (b == null ? 0 : -1) : b == null ? 1 : a - b;

/** Above 0 when `a` is harder: the first setting, then the second, then more reps or seconds. */
export const compareBySettings = (a: Ranked, b: Ranked, settings: ExerciseSetting[]) => {
  for (const s of settings) {
    const c = byNullable(settingRank(s, a.values?.[s.id]), settingRank(s, b.values?.[s.id]));
    if (c !== 0) return c;
  }
  return byNullable(a.work, b.work);
};

/** A number as name, value and unit ("feet 30 cm"); a unit that repeats the name goes ("notch 8"). */
const numberText = (s: NumberSetting, v: number) => {
  const name = s.name.toLowerCase();
  const unit = s.unit.trim();
  return unit && unit.toLowerCase() !== name ? `${name} ${v} ${unit}` : `${name} ${v}`;
};

/** One value as a chip: "notch 8", "feet 30 cm", "Chair", or "—" when missing or gone. */
export const valueText = (s: ExerciseSetting, v: SettingValue | undefined) => {
  if (settingRank(s, v) == null) return "—";
  return s.type === "number" ? numberText(s, v as number) : s.options.find(o => o.id === v)!.name;
};

export const settingsText = (settings: ExerciseSetting[], values: SetSettings | null | undefined) =>
  settings.map(s => valueText(s, values?.[s.id])).join(" · ");

export const capitalized = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** The form's row: "List · Bench → Chair" or "Number · notch, higher is harder". */
export const settingSummary = (s: ExerciseSetting) =>
  s.type === "number"
    ? `Number · ${s.unit || s.name.toLowerCase()}, ${s.harder} is harder`
    : `List · ${s.options.map(o => o.name).join(" → ")}`;

export const harderHelp = (s: NumberSetting) =>
  `${s.harder === "higher" ? "Higher" : "Lower"} is harder`;

/** The chart axis: a list's option name at that position, a number as itself. */
export const settingAxisText = (s: ExerciseSetting, v: number) =>
  s.type === "list"
    ? (s.options[Math.round(v)]?.name ?? "")
    : `${Math.round(Math.abs(v) * 100) / 100}`;

/** "last time notch 7" from last time's work sets, oldest first; null when none had a value. */
export const lastTimeText = (
  settings: ExerciseSetting[],
  lastTime: (SetSettings | null | undefined)[]
) => {
  const v = [...lastTime].reverse().find(x => hasAnyValue(x, settings));
  return v ? `last time ${settingsText(settings, v)}` : null;
};

/**
 * The strip's start: the last finished set's values in this workout, else last time's, else a
 * list's first option (a number stays empty until set). A gone option goes back to the first.
 */
export const startSettings = (
  settings: ExerciseSetting[],
  thisWorkout: (SetSettings | null | undefined)[],
  lastTime: (SetSettings | null | undefined)[]
): SetSettings => {
  const newest = (list: (SetSettings | null | undefined)[]) =>
    [...list].reverse().find(v => hasAnyValue(v, settings));
  const from = newest(thisWorkout) ?? newest(lastTime) ?? null;
  const out: SetSettings = {};
  for (const s of settings) {
    const v = from?.[s.id];
    if (v !== undefined && settingRank(s, v) != null) out[s.id] = v;
    else if (s.type === "list") out[s.id] = s.options[0].id;
  }
  return out;
};

/**
 * − / + on a number: from empty, + gives one step. Never below 0: − from 0 (or from empty) clears
 * the value, so undefined means "not set".
 */
export const shiftNumber = (
  s: NumberSetting,
  v: SettingValue | undefined,
  dir: 1 | -1
): number | undefined => {
  const from = typeof v === "number" ? v : undefined;
  if (dir === -1 && (from == null || from <= 0)) return undefined;
  return Math.max(0, Math.round(((from ?? 0) + dir * s.step) * 1000) / 1000);
};

/** A lower-is-harder number: charted as its rank, so a change reads the other way round */
export const lowerIsHarder = (s: ExerciseSetting | undefined) =>
  s?.type === "number" && s.harder === "lower";

/** The setting sheet's Done: a name, and a step above 0 or 2 named options. */
export const validSetting = (s: ExerciseSetting) =>
  !!s.name.trim() &&
  (s.type === "number"
    ? s.step > 0
    : s.options.length >= 2 && s.options.every(o => !!o.name.trim()));
