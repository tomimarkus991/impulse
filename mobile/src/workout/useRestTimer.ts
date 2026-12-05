import { useEffect, useRef, useState } from "react";
import { AppState, Vibration } from "react-native";
import { hasNativeRestSound } from "../../modules/workout-notification";
import { remainingSec } from "./restTimer";
import { playRestCountdown, startsCountdown } from "./restSound";
import {
  endRestTimer,
  getStoredRestTimer,
  StoredRestTimer,
  subscribeRestTimer,
} from "./restTimerStore";

/**
 * The stored rest timer as a ticking countdown. With `watch`, it also plays the 2-1-0 beeps (app
 * open only; when it's closed the rest notification plays them), vibrates and clears the timer at 0.
 * Only the app-wide RestTimerWatcher passes `watch`, so the buzz happens on any screen, once.
 */
export const useRestTimer = (watch = false) => {
  const [timer, setTimer] = useState<StoredRestTimer | null>(getStoredRestTimer);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => subscribeRestTimer(() => setTimer(getStoredRestTimer())), []);

  useEffect(() => {
    if (!timer) return;
    const tick = setInterval(() => setNow(new Date()), 250);
    return () => clearInterval(tick);
  }, [timer]);

  const left = timer ? remainingSec(timer.endsAt, now) : 0;

  // The beeps start at 2 s left, so the last one lands on 0
  const previousLeft = useRef<number | null>(null);
  useEffect(() => {
    if (!watch) return;
    const before = previousLeft.current;
    previousLeft.current = timer ? left : null;
    // Android's native alarm plays them (in the app too), so only other platforms play them here
    if (
      !hasNativeRestSound &&
      timer &&
      startsCountdown(before, left) &&
      AppState.currentState === "active"
    ) {
      playRestCountdown();
    }
  }, [watch, timer, left]);

  useEffect(() => {
    if (!watch || !timer || left > 0) return;
    // Buzz only when it just ran out with the app open; a timer that expired while closed clears silently
    const justEnded = Date.now() - Date.parse(timer.endsAt) < 2000;
    if (justEnded && AppState.currentState === "active") Vibration.vibrate([0, 400, 200, 400]);
    // Ran to the end: its length is the rest before the next set
    endRestTimer();
  }, [watch, timer, left]);

  return { timer, secondsLeft: left };
};
