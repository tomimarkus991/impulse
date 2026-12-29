import { useSyncExternalStore } from "react";
import { Storage } from "expo-sqlite/kv-store";
import { LEVELS, type Level } from "../workout/levelRank";

export { LEVELS } from "../workout/levelRank";
export type { Level } from "../workout/levelRank";

export type PlaceKind = "gym" | "home" | "both";
export type Gear = "bar" | "rings" | "dips" | "parallettes" | "bands" | "weights";
/** Where the user trains, from the first-launch steps or Settings. Saved only: nothing filters by it yet */
export type Place = { place: PlaceKind; gear: Gear[] };

export const LEVEL_LABEL: Record<Level, string> = {
  new: "New to this",
  some: "Some experience",
  advanced: "Advanced",
};
export const LEVEL_HINT: Record<Level, string> = {
  new: "Under 6 months, or starting again",
  some: "Training steadily for 6 months or more",
  advanced: "Years in, working toward specific goals",
};
/** The choice chips' words */
export const PLACE_LABEL: Record<PlaceKind, string> = { gym: "Gym", home: "Home", both: "Both" };
export const GEAR_LABEL: Record<Gear, string> = {
  bar: "Pull-up bar",
  rings: "Rings",
  dips: "Dip bars",
  parallettes: "Parallettes",
  bands: "Bands",
  weights: "Weights",
};
const PLACES = Object.keys(PLACE_LABEL) as PlaceKind[];
const GEAR = Object.keys(GEAR_LABEL) as Gear[];

const LEVEL_KEY = "profile.level";
const PLACE_KEY = "profile.place";

/** A saved level; anything else (missing, broken) is unset */
export const parseLevel = (raw: string | null): Level | null =>
  LEVELS.includes(raw as Level) ? (raw as Level) : null;

/** The gear in the chips' order, each once, unknown ones dropped */
export const inGearOrder = (gear: readonly unknown[]): Gear[] => GEAR.filter(g => gear.includes(g));

/** A saved place; anything unreadable is unset. The gym keeps no gear list */
export const parsePlace = (raw: string | null): Place | null => {
  if (raw == null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== "object" || v == null) return null;
  const { place, gear } = v as Record<string, unknown>;
  if (!PLACES.includes(place as PlaceKind)) return null;
  return {
    place: place as PlaceKind,
    gear: place === "gym" || !Array.isArray(gear) ? [] : inGearOrder(gear),
  };
};

/** Settings' subtitle for the level */
export const levelText = (l: Level | null) => (l ? LEVEL_LABEL[l] : "Not set");

/** Settings' subtitle for the place: "Gym", "Home · Pull-up bar, Rings" or "Not set" */
export const placeText = (p: Place | null) => {
  if (!p) return "Not set";
  const where = p.place === "both" ? "Gym and home" : PLACE_LABEL[p.place];
  return p.gear.length ? `${where} · ${p.gear.map(g => GEAR_LABEL[g]).join(", ")}` : where;
};

const read = <T>(key: string, parse: (raw: string | null) => T, fallback: T) => {
  try {
    return parse(Storage.getItemSync(key));
  } catch {
    return fallback;
  }
};

export const getLevel = () => read(LEVEL_KEY, parseLevel, null);
export const getPlace = () => read(PLACE_KEY, parsePlace, null);

// Settings and the suggestions redraw when either changes
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
// undefined until first read; null is a real "not set"
let level: Level | null | undefined;
let place: Place | null | undefined;

const write = (key: string, value: string) => {
  try {
    Storage.setItemSync(key, value);
  } catch {
    // Not saved: the next launch reads the old value
  }
  listeners.forEach(l => l());
};

export const setLevel = (l: Level) => {
  level = l;
  write(LEVEL_KEY, l);
};

export const setPlace = (p: Place) => {
  place = { place: p.place, gear: p.place === "gym" ? [] : inGearOrder(p.gear) };
  write(PLACE_KEY, JSON.stringify(place));
};

/** The level, redrawing the caller when it changes. The same value until then, as useSyncExternalStore needs */
export const useLevel = () =>
  useSyncExternalStore(subscribe, () => (level === undefined ? (level = getLevel()) : level));

/** The place, redrawing the caller when it changes */
export const usePlace = () =>
  useSyncExternalStore(subscribe, () => (place === undefined ? (place = getPlace()) : place));
