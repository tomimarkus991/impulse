import { Storage } from "expo-sqlite/kv-store";
import { WEIGHT_RANGES, type WeightRange } from "../measure/chart";
import { RANGES, type Range } from "../workout/progress/chart";

const KEY = "progress.chartRange";

/** The progress chart's last picked range, the same on every exercise. All until one is picked. */
export const getChartRange = (): Range => {
  try {
    const saved = Storage.getItemSync(KEY);
    return RANGES.find(r => r === saved) ?? "All";
  } catch {
    return "All";
  }
};

export const setChartRange = (range: Range) => {
  try {
    Storage.setItemSync(KEY, range);
  } catch {
    // Not saved: the chart opens on All next time
  }
};

const AVERAGE_KEY = "progress.averageOnly";

/** Whether the progress chart shows only its 4-week average, the same on every exercise. */
export const getAverageOnly = (): boolean => {
  try {
    return Storage.getItemSync(AVERAGE_KEY) === "1";
  } catch {
    return false;
  }
};

export const setAverageOnly = (on: boolean) => {
  try {
    Storage.setItemSync(AVERAGE_KEY, on ? "1" : "0");
  } catch {
    // Not saved: the chart opens with both lines next time
  }
};

const WEIGHT_KEY = "progress.weightRange";

/** The weight chart's last picked range; All until one is picked */
export const getWeightRange = (): WeightRange => {
  try {
    const saved = Storage.getItemSync(WEIGHT_KEY);
    return WEIGHT_RANGES.find(r => r === saved) ?? "All";
  } catch {
    return "All";
  }
};

export const setWeightRange = (range: WeightRange) => {
  try {
    Storage.setItemSync(WEIGHT_KEY, range);
  } catch {
    // Not saved: the chart opens on All next time
  }
};

const WEIGHT_YEAR_KEY = "progress.weightYear";

/** The year the weight chart shows instead of a range, or null for the range */
export const getWeightYear = (): number | null => {
  try {
    const year = Number(Storage.getItemSync(WEIGHT_YEAR_KEY));
    return Number.isInteger(year) && year > 0 ? year : null;
  } catch {
    return null;
  }
};

export const setWeightYear = (year: number | null) => {
  try {
    Storage.setItemSync(WEIGHT_YEAR_KEY, year == null ? "" : String(year));
  } catch {
    // Not saved: the chart opens on its range next time
  }
};
