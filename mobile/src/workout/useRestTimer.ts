import { useEffect, useState } from "react";
import { AppState, Vibration } from "react-native";
import { remainingSec } from "./restTimer";
import {
  clearRestTimer,
  getStoredRestTimer,
  StoredRestTimer,
  subscribeRestTimer,
} from "./restTimerStore";

/**
 * The stored rest timer as a ticking countdown. With `watch`, it also vibrates and clears the timer at 0.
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

  useEffect(() => {
    if (!watch || !timer || left > 0) return;
    // Buzz only when it just ran out with the app open; a timer that expired while closed clears silently
    const justEnded = Date.now() - Date.parse(timer.endsAt) < 2000;
    if (justEnded && AppState.currentState === "active") Vibration.vibrate([0, 400, 200, 400]);
    clearRestTimer();
  }, [watch, timer, left]);

  return { timer, secondsLeft: left };
};
