import React, { useState } from "react";
import { View } from "react-native";
import { withScore, type PainEntry, type PainReason, type SkipPain } from "../../workout/pain";
import { togglePainSpot } from "../../workout/setTags";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { BackButton, REASONS, ReasonRow, WHERE } from "./ExerciseMenuSheet";
import { PainPicker } from "./PainPicker";

/**
 * "Why skip this set?", right after a set was swiped away. The set is already skipped, so this
 * only adds why: a spot (hurts, protecting, feels off) goes to `onSave`; Just skip or closing
 * the sheet keeps the plain skip.
 */
export const SkipSetSheet = ({
  onSave,
  onClose,
}: {
  onSave: (skip: SkipPain) => void;
  onClose: () => void;
}) => {
  const [reason, setReason] = useState<PainReason | null>(null);
  const [spots, setSpots] = useState<PainEntry[]>([]);

  return (
    <Sheet visible onClose={onClose}>
      <View className="flex-row items-center gap-1">
        {reason && <BackButton onPress={() => setReason(null)} />}
        <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold" numberOfLines={2}>
          {reason ? WHERE[reason].title : "Why skip this set?"}
        </P>
      </View>
      {!reason ? (
        <>
          <P className="-mt-2 text-[13px] text-[#8e8e93]">Optional. Swipe down to just skip.</P>
          <View className="gap-2">
            {REASONS.map(r => (
              <ReasonRow
                key={r.title}
                emoji={r.emoji}
                title={r.title}
                subtitle={r.subtitle}
                onPress={() => {
                  if (!r.reason) return onClose();
                  setSpots([]);
                  setReason(r.reason);
                }}
              />
            ))}
          </View>
        </>
      ) : (
        <>
          <PainPicker
            spots={spots}
            scores={reason === "pain"}
            hint={WHERE[reason].hint}
            onPick={spot => setSpots(p => togglePainSpot({ tags: ["pain"], pain: p }, spot).pain)}
            onScore={(spot, n) => setSpots(p => withScore(p, spot, n))}
          />
          <RealButton
            title="Save"
            disabled={!spots.length}
            onPress={() => onSave({ reason, spots })}
          />
        </>
      )}
    </Sheet>
  );
};
