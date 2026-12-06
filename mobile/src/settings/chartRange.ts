import { Storage } from "expo-sqlite/kv-store";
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
