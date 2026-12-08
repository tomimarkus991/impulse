import React from "react";
import { View } from "react-native";
import { fixLabel, keepLabel, why } from "../../workout/guardrails/copy";
import type { Watched } from "../../workout/guardrails/index";
import { firstSentence } from "../../workout/guardrails/startCards";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { SEVERITY_COLOR } from "./colors";

/**
 * A warning at the start of a workout (spec 1.3): its title and why in short, a blue fix button
 * and a grey keep button that opens the override sheet
 */
export const GuardrailStartCard = ({
  warning: w,
  names,
  onFix,
  onKeep,
}: {
  warning: Watched;
  names: Map<string, string>;
  onFix: () => void;
  onKeep: () => void;
}) => {
  const label = fixLabel(w, names, true);
  return (
    <View
      className="rounded-[18px] bg-[#222221] p-3 gap-1.5"
      style={{ borderLeftWidth: 3, borderLeftColor: SEVERITY_COLOR[w.severity] }}
    >
      <P className="text-[16px]" fontFamily="Rubik-SemiBold">
        {w.title}
      </P>
      <P className="text-[14px] text-[#a1a1a6]">{firstSentence(why(w))}</P>
      <View className="gap-2 mt-1.5">
        {label && <RealButton size="pill" title={label} onPress={onFix} />}
        <RealButton size="pill" variant="neutral" title={keepLabel(w)} onPress={onKeep} />
      </View>
    </View>
  );
};
