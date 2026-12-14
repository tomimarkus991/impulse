import { Storage } from "expo-sqlite/kv-store";
import { DEFAULT_SITES, orderSites, type SiteKey } from "../measure/sites";

const SITES_KEY = "measure.selectedSites";
const REMINDER_KEY = "measure.reminderId";

/** The sites the last measurement flow had ticked, in the flow's order. The defaults until one is saved. */
export const getSelectedSites = (): SiteKey[] => {
  try {
    const saved = Storage.getItemSync(SITES_KEY);
    if (saved == null) return DEFAULT_SITES;
    const keys: unknown = JSON.parse(saved);
    if (!Array.isArray(keys)) return DEFAULT_SITES;
    return orderSites(keys.filter((k): k is string => typeof k === "string"));
  } catch {
    return DEFAULT_SITES;
  }
};

export const setSelectedSites = (keys: readonly SiteKey[]) => {
  try {
    Storage.setItemSync(SITES_KEY, JSON.stringify(keys));
  } catch {
    // Not saved: the flow opens on the defaults next time
  }
};

/** The scheduled "measure tomorrow" notification, so a new one can replace it */
export const getMeasureReminderId = (): string | null => {
  try {
    return Storage.getItemSync(REMINDER_KEY);
  } catch {
    return null;
  }
};

export const setMeasureReminderId = (id: string | null) => {
  try {
    if (id == null) Storage.removeItemSync(REMINDER_KEY);
    else Storage.setItemSync(REMINDER_KEY, id);
  } catch {
    // Not saved: an earlier reminder may stay scheduled next to a new one
  }
};
