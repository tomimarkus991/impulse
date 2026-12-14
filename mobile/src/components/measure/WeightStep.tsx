import { format } from "date-fns";
import React from "react";
import { View } from "react-native";
import type { SelectWeighIn } from "../../db/types";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { KgField } from "./KgField";
import { StepBody } from "./StepBody";

/** Step 3: bodyweight, prefilled with today's weigh-in. Skipping writes none. */
export const WeightStep = ({
  kg,
  today,
  onChange,
  onSkip,
  onNext,
}: {
  kg: number | null;
  today: SelectWeighIn | null;
  onChange: (kg: number | null) => void;
  onSkip: () => void;
  onNext: () => void;
}) => (
  <StepBody
    buttons={
      <View className="flex-row gap-3">
        <RealButton className="flex-1" variant="neutral" title="Skip" onPress={onSkip} />
        <RealButton className="flex-1" title="Next" disabled={kg == null} onPress={onNext} />
      </View>
    }
  >
    <View className="gap-1 pt-4">
      <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
        Bodyweight
      </P>
      <P className="text-[15px] text-[#a1a1a6]">
        Morning, before eating, as little on as you can. Workout weight stays separate.
      </P>
    </View>
    <KgField value={kg} onChange={onChange} />
    {today && kg === today.kg && (
      <P className="text-center text-[14px] text-[#8e8e93]">
        {`From today ${format(new Date(today.at), "HH:mm")}`}
      </P>
    )}
  </StepBody>
);
