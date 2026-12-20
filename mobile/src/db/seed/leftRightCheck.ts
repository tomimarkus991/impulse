import { Storage } from "expo-sqlite/kv-store";
import { markDataChanged } from "../../sync/upload";

/** The last per-side pass this phone flagged for upload: "1" for 0066, "2" for 0069 too. */
const KEY = "exercises.leftRightCheckSynced";
const PASS = "2";

/**
 * Migrations 0066 and 0069 (left and right side check) change `perSide` on library exercises, but
 * a .sql migration can't mark the data changed. This does it once per pass, so the next upload
 * carries the fix.
 */
export const syncLeftRightCheck = () => {
  if (Storage.getItemSync(KEY) === PASS) return;
  markDataChanged();
  Storage.setItemSync(KEY, PASS);
};
