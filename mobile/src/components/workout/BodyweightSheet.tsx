import React, { useState } from "react";
import { View } from "react-native";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";

const STEP = 0.1;
const FALLBACK_KG = 70;
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The workout's bodyweight: clothed and mid-training, so it stays apart from morning weigh-ins.
 * − / + step 0.1 kg and repeat while held.
 */
export const BodyweightSheet = ({
  initial,
  onSave,
  onClose,
}: {
  initial: number | null;
  onSave: (kg: number) => void;
  onClose: () => void;
}) => {
  const [kg, setKg] = useState(() => round1(initial ?? FALLBACK_KG));
  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        Bodyweight
      </P>
      <View className="flex-row items-center justify-between py-2">
        <StepButton
          icon="remove"
          label="0.1 kg less"
          size={56}
          onStep={() => setKg(v => Math.max(0, round1(v - STEP)))}
        />
        <View className="flex-row items-baseline gap-1.5">
          <P
            className="text-[56px] leading-[64px]"
            fontFamily="Rubik-ExtraBold"
            style={{ fontVariant: ["tabular-nums"] }}
            accessibilityLiveRegion="polite"
          >
            {kg.toFixed(1)}
          </P>
          <P className="text-xl text-[#a1a1a6]" fontFamily="Rubik-Medium">
            kg
          </P>
        </View>
        <StepButton
          icon="add"
          label="0.1 kg more"
          size={56}
          onStep={() => setKg(v => round1(v + STEP))}
        />
      </View>
      <P className="text-center text-[15px] text-[#a1a1a6]">With clothes, during training</P>
      <RealButton title="Save" onPress={() => onSave(kg)} />
    </Sheet>
  );
};
