import React from "react";
import { View } from "react-native";
import { painInfo, type PainEntry } from "../../workout/pain";
import { painSpotLabel } from "../../workout/setTags";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * Opens when pain of 7 or more is logged during a workout: training through pain this strong can
 * make it worse, so it asks to stop. End workout ends it at once; the next workouts skip the spot's
 * exercises (the pain guardrail).
 */
export const StopTrainingSheet = ({
  pain,
  onEnd,
  onKeepGoing,
}: {
  pain: PainEntry;
  onEnd: () => void;
  onKeepGoing: () => void;
}) => {
  const info = painInfo(pain.score);
  return (
    <Sheet visible onClose={onKeepGoing}>
      <View className="gap-2">
        <View className="self-start rounded-lg px-2 py-1" style={{ backgroundColor: info.color }}>
          <P className="text-[13px] text-[#1c1c1c]" fontFamily="Rubik-Bold">
            {cap(painSpotLabel(pain))} · {pain.score}/10
          </P>
        </View>
        <P className="text-2xl" fontFamily="Rubik-SemiBold">
          Stop training today
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          Pain this strong is a sign to stop. Training through it can hurt you even more. Rest it,
          and if it is still this bad tomorrow, get it checked.
        </P>
      </View>
      <RealButton variant="danger" icon="stop" title="End workout" onPress={onEnd} />
      <RealButton variant="neutral" title="Keep going anyway" onPress={onKeepGoing} />
    </Sheet>
  );
};
