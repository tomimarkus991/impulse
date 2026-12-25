import { Storage } from "expo-sqlite/kv-store";

/**
 * What the user did with a week's drafts (workout/nextWeekDraft), on this phone: Dismiss hides the
 * whole week, Drop one draft. Keyed by the week's Monday (yyyy-MM-dd); only the newest weeks stay.
 */
type WeekState = { dismissed?: boolean; dropped: string[] };
type State = Record<string, WeekState>;

const KEY = "calendar.nextWeekDrafts";
const KEEP_WEEKS = 4;

const read = (): State => {
  try {
    const raw = Storage.getItemSync(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const write = (state: State) => {
  const kept = Object.keys(state).sort().slice(-KEEP_WEEKS);
  try {
    Storage.setItemSync(KEY, JSON.stringify(Object.fromEntries(kept.map(k => [k, state[k]]))));
  } catch {
    // Not saved: the drafts come back on the next visit
  }
};

export const loadWeekDraftState = (week: string) => {
  const s = read()[week];
  return {
    dismissed: !!s?.dismissed,
    dropped: new Set(Array.isArray(s?.dropped) ? s.dropped : []),
  };
};

export const dismissWeekDrafts = (week: string) => {
  const state = read();
  state[week] = { dropped: state[week]?.dropped ?? [], dismissed: true };
  write(state);
};

export const dropWeekDraft = (week: string, key: string) => {
  const state = read();
  const dropped = state[week]?.dropped ?? [];
  state[week] = { ...state[week], dropped: [...new Set([...dropped, key])] };
  write(state);
};
