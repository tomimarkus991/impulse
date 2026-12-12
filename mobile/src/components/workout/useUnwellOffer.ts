import { useEffect, useState } from "react";
import { loadUnwellOffer, type UnwellInput } from "../../db/bodyLog";
import { isLightOffered, markLightOffered } from "../../settings/lightOffered";
import { unwellLines, type UnwellOffer } from "../../workout/unwellOffer";

/**
 * The Unwell light version offer on an active workout: due at the start (unwellOffer), or right
 * after Unwell is saved from a skipped set. A workout's offer is answered once: `markShown` runs
 * on Use or Keep (readiness's offer too), so an unanswered one comes back after leaving the screen.
 */
export const useUnwellOffer = (workoutId: string, active: boolean) => {
  const [offer, setOffer] = useState<UnwellOffer | null>(null);

  useEffect(() => {
    if (!active || isLightOffered(workoutId)) return;
    let live = true;
    loadUnwellOffer(workoutId)
      .then(o => live && setOffer(o))
      .catch(e => console.warn("Failed to load the Unwell offer", e));
    return () => {
      live = false;
    };
  }, [workoutId, active]);

  return {
    offer,
    /** After Unwell was saved mid-workout: offers for the sets still to do, unless one showed */
    saved: (u: UnwellInput) => {
      if (isLightOffered(workoutId)) return;
      setOffer(unwellLines({ ...u, id: "", goneOn: null }, new Date()));
    },
    markShown: () => markLightOffered(workoutId),
    clear: () => setOffer(null),
  };
};
