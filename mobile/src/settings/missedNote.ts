import { Storage } from "expo-sqlite/kv-store";
import { parseDismissedMissedNotes, pushDismissedMissedNote } from "../workout/missedNote";

const KEY = "calendar.missedNoteDismissed";

const read = () => {
  try {
    return parseDismissedMissedNotes(Storage.getItemSync(KEY));
  } catch {
    return [];
  }
};

/** Event ids whose missed-day note was closed with ✕, on this phone. */
export const loadDismissedMissedNotes = () => new Set(read());

export const dismissMissedNote = (eventId: number) => {
  try {
    Storage.setItemSync(KEY, JSON.stringify(pushDismissedMissedNote(read(), eventId)));
  } catch {
    // Not saved: the note shows again on the next visit
  }
};
