import React, { useEffect, useState } from "react";
import { loadDayPain } from "../../db/pain";
import { withScore, type PainEntry } from "../../workout/pain";
import { togglePainSpot } from "../../workout/setTags";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { PainPicker } from "../workout/PainPicker";

/**
 * "Where does it hurt?" for a day: an injured outcome's spots (workoutId) or pain logged on the
 * day with Log pain (no workoutId). Save hands the spots back; the caller stores them.
 * `fresh` starts empty instead of loading the date's logged pain (a new injury).
 */
export const DayPainSheet = ({
  date,
  workoutId,
  fresh = false,
  onSave,
  onClose,
}: {
  date: string;
  workoutId: string | null;
  fresh?: boolean;
  onSave: (entries: PainEntry[]) => void;
  onClose: () => void;
}) => {
  const [pain, setPain] = useState<PainEntry[]>([]);
  useEffect(() => {
    if (fresh) return;
    let live = true;
    loadDayPain(date, workoutId).then(p => live && setPain(p));
    return () => {
      live = false;
    };
  }, [date, workoutId, fresh]);

  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        Where does it hurt?
      </P>
      <PainPicker
        spots={pain}
        onPick={spot => setPain(p => togglePainSpot({ tags: ["pain"], pain: p }, spot).pain)}
        onScore={(spot, n) => setPain(p => withScore(p, spot, n))}
      />
      <RealButton variant="success" title="Save" onPress={() => onSave(pain)} />
    </Sheet>
  );
};
