import React, { useEffect, useState } from "react";
import { AppState, Modal } from "react-native";
import { momentOf, quietToCelebrate } from "../../achievements/celebrate";
import { loadAchievements } from "../../achievements/load";
import type { BadgeState } from "../../achievements/types";
import { getActiveWorkout } from "../../db/workoutSession";
import { getCelebrated, setCelebrated } from "../../settings/celebrated";
import { CardMoment } from "./CardMoment";

/** How long iOS needs to dismiss the finish page's Modal before ours can present. */
const AFTER_CLOSE_MS = 400;

let held = false;
let checkNow: (() => void) | null = null;

/**
 * The finish page holds celebrations while open; letting go checks again, after its Modal has
 * gone (iOS won't present ours while one is still dismissing).
 */
export const holdCelebrations = (hold: boolean) => {
  held = hold;
  if (!hold) setTimeout(() => checkNow?.(), AFTER_CLOSE_MS);
};

/**
 * Quiet badges unlock when their week ends, not in a workout (spec 4): check on app open and on
 * every return to the foreground, and play the highest new one from Advanced up over the screen.
 */
export const CelebrationHost = () => {
  const [play, setPlay] = useState<BadgeState | null>(null);
  useEffect(() => {
    let running = false;
    const check = async () => {
      if (running) return;
      running = true;
      try {
        // Nothing interrupts a set (spec 4): not during a workout, nor over its finish page
        if (held || (await getActiveWorkout())) return;
        const { states } = await loadAchievements();
        // A workout or its finish page may have started while achievements loaded: mark nothing,
        // the check runs again when the finish page closes
        if (held || (await getActiveWorkout())) return;
        const saved = getCelebrated();
        const r = quietToCelebrate(states, saved);
        if (saved == null || r.celebrated.length !== saved.length) setCelebrated(r.celebrated);
        if (r.play) setPlay(r.play);
      } catch (e) {
        console.warn("Celebrations: achievements failed to load", e);
      } finally {
        running = false;
      }
    };
    checkNow = check;
    check();
    const sub = AppState.addEventListener("change", s => {
      if (s === "active") check();
    });
    return () => {
      checkNow = null;
      sub.remove();
    };
  }, []);
  if (!play) return null;
  const moment = momentOf(play.badge.level);
  return (
    <Modal
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={() => setPlay(null)}
    >
      <CardMoment
        state={play}
        moment={moment === "line" ? "card" : moment}
        onDone={() => setPlay(null)}
      />
    </Modal>
  );
};
