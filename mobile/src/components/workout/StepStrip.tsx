import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";
import { Icon } from "../ui/Icon";

const GREEN = "#30D158";

/** A progression suggestion as the workout card shows it (spec 22, mockup 1B) */
export type StepStripData = {
  /** "Wall HSPU", "+2.5 kg", "Wall HSPU or Archer push-up" */
  target: string;
  /** "Every set hit 12 twice" */
  reason: string;
};

/**
 * The green strip under a card's header: ▲ Ready for Wall HSPU, why, then Not yet and Use. Louder
 * than the bump line on purpose: a new exercise is a bigger change than +2.5 kg.
 */
export const StepStrip = ({
  step,
  onUse,
  onNotYet,
}: {
  step: StepStripData;
  /** Absent on a card that can't be changed: then only the line shows */
  onUse?: () => void;
  onNotYet?: () => void;
}) => (
  <View
    className="flex-row items-center gap-2 rounded-[12px] px-2.5 py-2 mt-1"
    style={{ backgroundColor: "rgba(48,209,88,0.12)" }}
  >
    <Icon name="arrow-up" size={16} color={GREEN} />
    <View className="flex-1">
      <P className="text-[14px] text-white" fontFamily="Rubik-Medium" numberOfLines={2}>
        Ready for {step.target}
      </P>
      <P className="text-[12px] text-[#a1a1a6]">{step.reason}</P>
    </View>
    {onNotYet && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Not yet: keep this exercise as it is`}
        onPress={onNotYet}
        hitSlop={8}
        className="px-1 active:opacity-60"
      >
        <P className="text-[13px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
          Not yet
        </P>
      </Pressable>
    )}
    {onUse && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Use ${step.target}, today and in the routine`}
        onPress={onUse}
        hitSlop={6}
        className="rounded-[8px] px-2.5 py-1 active:opacity-70"
        style={{ backgroundColor: GREEN }}
      >
        <P className="text-[13px] text-[#08240f]" fontFamily="Rubik-SemiBold">
          Use
        </P>
      </Pressable>
    )}
  </View>
);
