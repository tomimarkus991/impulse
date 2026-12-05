import React, { useState } from "react";
import { View } from "react-native";
import { swapCopy } from "../../workout/swapExercise";
import { P } from "../P";
import { StepRow } from "../templates/TemplateItemCard";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

/**
 * "Swap exercise", after picking: how many of the sets left go to the picked exercise. The
 * original's other sets follow it.
 */
export const SwapSetsSheet = ({
  picked,
  original,
  done,
  left,
  onSwap,
  onClose,
}: {
  picked: string;
  original: string;
  /** Work sets done on the card (confirmed or skipped); they stay where they are */
  done: number;
  /** Sets still to do: the most that can be swapped */
  left: number;
  onSwap: (sets: number) => void;
  onClose: () => void;
}) => {
  const [sets, setSets] = useState(left);
  const copy = swapCopy({ done, left, sets, picked, original });
  return (
    <Sheet visible onClose={onClose}>
      <View className="gap-1">
        <P className="text-xl" fontFamily="Rubik-SemiBold" numberOfLines={2}>
          {picked}
        </P>
        <P className="text-[15px] text-[#a1a1a6]">{copy.status}</P>
      </View>
      <View className="gap-1.5">
        <StepRow
          label={`Sets of ${picked}`}
          text={String(sets)}
          empty={false}
          onStep={dir => setSets(n => Math.min(left, Math.max(1, n + dir)))}
          canLess={sets > 1}
          canMore={sets < left}
        />
        {copy.then && <P className="text-[13px] text-[#8e8e93]">{copy.then}</P>}
      </View>
      <RealButton icon="swap-horizontal" title={copy.button} onPress={() => onSwap(sets)} />
    </Sheet>
  );
};
