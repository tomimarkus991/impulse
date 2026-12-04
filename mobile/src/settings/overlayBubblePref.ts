import { Storage } from "expo-sqlite/kv-store";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { canDrawOverlays } from "../../modules/workout-notification";
import {
  nextOverlaySnooze,
  OVERLAY_PREF_KEY,
  OVERLAY_SNOOZE_KEY,
  OverlayPref,
  OverlaySnooze,
  parseOverlayPref,
  parseOverlaySnooze,
} from "../workout/overlayBubble";

const listeners = new Set<() => void>();

export const getOverlayPref = (): OverlayPref => {
  try {
    return parseOverlayPref(Storage.getItemSync(OVERLAY_PREF_KEY));
  } catch {
    return null;
  }
};

export const setOverlayPref = (pref: "on" | "off") => {
  try {
    Storage.setItemSync(OVERLAY_PREF_KEY, pref);
  } catch {
    // Not saved: it asks again at the next workout
  }
  listeners.forEach(l => l());
};

export const getOverlaySnooze = (): OverlaySnooze | null => {
  try {
    return parseOverlaySnooze(Storage.getItemSync(OVERLAY_SNOOZE_KEY));
  } catch {
    return null;
  }
};

/** "Not now": puts the ask off for longer each time. Returns the days until it asks again. */
export const snoozeOverlayAsk = (now = new Date()) => {
  const snooze = nextOverlaySnooze(getOverlaySnooze(), now);
  try {
    Storage.setItemSync(OVERLAY_SNOOZE_KEY, JSON.stringify(snooze));
  } catch {
    // Not saved: it asks again at the next workout
  }
  return Math.round((Date.parse(snooze.until) - now.getTime()) / 86_400_000);
};

/** The bubble preference, updated when Settings or the first-workout sheet changes it. */
export const useOverlayPref = () => {
  const [pref, setPref] = useState(getOverlayPref);
  useEffect(() => {
    const listener = () => setPref(getOverlayPref());
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return pref;
};

/** Whether Android allows drawing over other apps; checked again on every return to the app. */
export const useOverlayAllowed = () => {
  const [allowed, setAllowed] = useState(canDrawOverlays);
  useEffect(() => {
    const sub = AppState.addEventListener("change", s => {
      if (s === "active") setAllowed(canDrawOverlays());
    });
    return () => sub.remove();
  }, []);
  return allowed;
};
