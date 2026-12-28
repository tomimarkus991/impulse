import React, { useState } from "react";
import { View } from "react-native";
import type { UnwellInput } from "../../db/bodyLog";
import { withScore, type PainEntry, type PainReason, type SkipPain } from "../../workout/pain";
import { togglePainSpot } from "../../workout/setTags";
import { UNWELL_TEAL, UnwellForm, unwellMissing, useUnwellDraft } from "../bodyLog/UnwellForm";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { BackButton, REASONS, ReasonRow, WHERE } from "./ExerciseMenuSheet";
import { PainPicker } from "./PainPicker";

/** Feeling unwell has no spot; it goes to the Body log instead, before Just skip */
const UNWELL_ROW = {
  icon: "unwell",
  title: "Not feeling well",
  subtitle: "Sick, run down, something coming",
} as const;
const ROWS = [...REASONS.slice(0, -1), UNWELL_ROW, ...REASONS.slice(-1)];

/**
 * "Why skip this set?", right after a set was swiped away. The set is already skipped, so this
 * only adds why: a spot (hurts, protecting, feels off) goes to `onSave`; Not feeling well goes to
 * `onUnwell`; Just skip or closing the sheet keeps the plain skip.
 */
export const SkipSetSheet = ({
  onSave,
  onUnwell,
  onClose,
}: {
  onSave: (skip: SkipPain) => void;
  onUnwell: (unwell: UnwellInput) => void;
  onClose: () => void;
}) => {
  const [reason, setReason] = useState<PainReason | "unwell" | null>(null);
  const [spots, setSpots] = useState<PainEntry[]>([]);
  const unwell = useUnwellDraft();

  return (
    <Sheet visible onClose={onClose}>
      <View className="flex-row items-center gap-1">
        {reason && <BackButton onPress={() => setReason(null)} />}
        <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold" numberOfLines={2}>
          {reason === "unwell"
            ? UNWELL_ROW.title
            : reason
              ? WHERE[reason].title
              : "Why skip this set?"}
        </P>
      </View>
      {!reason ? (
        <>
          <P className="-mt-2 text-[13px] text-[#8e8e93]">Optional. Swipe down to just skip.</P>
          <View className="gap-2">
            {ROWS.map(r => (
              <ReasonRow
                key={r.title}
                icon={r.icon}
                title={r.title}
                subtitle={r.subtitle}
                onPress={() => {
                  if (r === UNWELL_ROW) return setReason("unwell");
                  if (!("reason" in r) || !r.reason) return onClose();
                  setSpots([]);
                  setReason(r.reason);
                }}
              />
            ))}
          </View>
        </>
      ) : reason === "unwell" ? (
        <>
          <UnwellForm draft={unwell} />
          <RealButton
            title={unwellMissing(unwell) ?? "Save · skip this set"}
            color={UNWELL_TEAL}
            disabled={!unwell.input}
            onPress={() => unwell.input && onUnwell(unwell.input)}
          />
          <P className="-mt-1 text-[13px] text-center text-[#8e8e93]">
            Saved to your Body log as "Unwell", so the calendar and next workouts know too.
          </P>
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
