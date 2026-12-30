import { Storage } from "expo-sqlite/kv-store";

const KEY = "onboarding.glutesStarterNote";

/**
 * The preset the first-launch Glutes starter filled, whose page shows a note about it until its ✕
 * clears this; null once cleared, or when no starter was added.
 */
export const glutesStarterNotePreset = (): number | null => {
  try {
    const id = Number(Storage.getItemSync(KEY));
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
};

export const showGlutesStarterNote = (presetId: number) => {
  try {
    Storage.setItemSync(KEY, String(presetId));
  } catch {
    // Not saved: the starter is still there, only the note about it is missing
  }
};

export const clearGlutesStarterNote = () => {
  try {
    Storage.removeItemSync(KEY);
  } catch {
    // Not cleared: the note shows again next time the page opens
  }
};
