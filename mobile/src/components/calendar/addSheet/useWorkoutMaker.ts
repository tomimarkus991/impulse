import { useMemo, useState } from "react";
import { loadGeneratorData } from "../../../db/generatedWorkout";
import type { SelectPreset } from "../../../db/types";
import {
  addLeftOut,
  generateWorkout,
  pickGroups,
  ruledOutGroups,
  swapRow,
  type GenInput,
  type Generated,
  type TrainChoice,
} from "../../../workout/generate";

type Data = Omit<GenInput, "minutes" | "groups" | "goEasy">;

/**
 * "Make a workout" (roadmap 41): the picks on its first view and the made workout on its second.
 * Kept out here, as the add sheet switches between its views.
 */
export const useWorkoutMaker = () => {
  const [minutes, setMinutes] = useState(45);
  const [choices, setChoices] = useState<TrainChoice[]>(["full"]);
  const [goEasy, setGoEasy] = useState(true);
  const [data, setData] = useState<Data | null>(null);
  const [made, setMade] = useState<Generated | null>(null);
  // "Save as preset" was tapped: Start then starts that routine
  const [saved, setSaved] = useState<SelectPreset | null>(null);

  const ruledOut = useMemo(
    () => (data ? ruledOutGroups({ ...data, goEasy }) : new Map()),
    [data, goEasy]
  );
  // A struck chip drops out of the picks, and comes back when the switch goes off
  const picked = choices.filter(c => c === "full" || !ruledOut.has(c));

  return {
    minutes,
    setMinutes,
    choices: picked,
    tap: (c: TrainChoice) => setChoices(pickGroups(picked, c)),
    goEasy,
    setGoEasy,
    spots: data?.spots ?? [],
    ruledOut,
    loaded: data != null,
    made,
    saved,
    setSaved,
    /** Every open starts from the defaults, with fresh history and pain */
    reset: async () => {
      setMinutes(45);
      setChoices(["full"]);
      setGoEasy(true);
      setMade(null);
      setSaved(null);
      setData(await loadGeneratorData());
    },
    make: () => {
      if (!data || !picked.length) return null;
      const w = generateWorkout({ ...data, minutes, groups: picked, goEasy });
      setMade(w);
      setSaved(null);
      return w;
    },
    swap: (index: number) => {
      setMade(w => (w ? swapRow(w, index) : w));
      setSaved(null);
    },
    addBack: (id: string) => {
      setMade(w => (w ? addLeftOut(w, id) : w));
      setSaved(null);
    },
  };
};

export type WorkoutMaker = ReturnType<typeof useWorkoutMaker>;
