import { Storage } from "expo-sqlite/kv-store";
import { markDataChanged } from "../../sync/upload";

/** Set once this phone has flagged migration 0066's per-side fixes for upload. */
const KEY = "exercises.leftRightCheckSynced";

/**
 * Migration 0066 (left and right side check) changes `perSide` on library exercises, but a .sql
 * migration can't mark the data changed. This does it once, so the next upload carries the fix.
 */
export const syncLeftRightCheck = () => {
  if (Storage.getItemSync(KEY)) return;
  markDataChanged();
  Storage.setItemSync(KEY, "1");
};
