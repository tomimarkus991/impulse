import React, { useEffect, useState } from "react";
import { AppState, Modal } from "react-native";
import { momentOf, quietToCelebrate } from "../../achievements/celebrate";
import { loadAchievements } from "../../achievements/load";
import type { BadgeState } from "../../achievements/types";
import { getActiveWorkout } from "../../db/workoutSession";
import { getCelebrated, setCelebrated } from "../../settings/celebrated";
import { CardMoment } from "./CardMoment";

let held = false;
let checkNow: (() => void) | null = null;

/** The finish page holds celebrations while open; letting go checks again. */
export const holdCelebrations = (hold: boolean) => {
  held = hold;
  if (!hold) checkNow?.();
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
        const saved = getCelebrated();
        const r = quietToCelebrate(states, saved);
        if (saved == null || r.celebrated.length !== saved.length) setCelebrated(r.celebrated);
        // The finish page may have opened while achievements loaded
        if (r.play && !held) setPlay(r.play);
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
