import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { loadLatestWeighIn, saveWeighIn } from "../../db/measurements";
import { changeSince, dayAndTime } from "../../measure/display";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { KgField } from "./KgField";

/** The quick weigh-in (spec 8 §3.2): one kg field prefilled with the latest weigh-in, and Save */
export const WeighInSheet = ({ onClose }: { onClose: () => void }) => {
  const now = useMemo(() => new Date(), []);
  const latest = useMemo(() => loadLatestWeighIn(), []);
  const [kg, setKg] = useState<number | null>(latest?.kg ?? null);

  const save = () => {
    if (kg == null) return;
    saveWeighIn(kg);
    onClose();
  };

  return (
    <Sheet visible onClose={onClose}>
      <View className="gap-1">
        <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">
          {`Weigh-in · ${dayAndTime(now, now)}`}
        </P>
        <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
          Your weight
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          Morning, before eating, as little on as you can. Workout weight stays separate.
        </P>
      </View>
      <KgField value={kg} onChange={setKg} />
      {latest && kg != null && (
        <P className="text-center text-[15px] text-[#a1a1a6]">{changeSince(kg, latest, now)}</P>
      )}
      <RealButton title="Save" disabled={kg == null} onPress={save} />
    </Sheet>
  );
};
