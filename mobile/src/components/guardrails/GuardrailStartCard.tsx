import React from "react";
import { View } from "react-native";
import {
  cardWhy,
  EASE_INSTEAD,
  fixChips,
  fixLabel,
  keepLabel,
  painSource,
} from "../../workout/guardrails/copy";
import type { Watched } from "../../workout/guardrails/index";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { SEVERITY_COLOR } from "./colors";

/**
 * A warning at the start of a workout (spec 1.3): its title and why in short, a blue fix button
 * and a grey keep button that opens the override sheet. A pain card also shows its score and
 * where it came from, chips for every exercise the fix touches (`easier`: an exercise's easier
 * ladder step, for an ease back in), and, on a skip, "Ease them back in instead" (`onEase`).
 */
export const GuardrailStartCard = ({
  warning: w,
  names,
  easier,
  onFix,
  onEase,
  onKeep,
}: {
  warning: Watched;
  names: Map<string, string>;
  easier: Map<string, string>;
  onFix: () => void;
  onEase?: () => void;
  onKeep: () => void;
}) => {
  const label = fixLabel(w, names, true);
  const color = SEVERITY_COLOR[w.severity];
  const pain = w.rule === "pain";
  const source = pain ? painSource(w, names) : null;
  const chips = pain ? fixChips(w, names, easier) : [];
  return (
    <View
      className="rounded-[18px] bg-[#222221] p-3 gap-1.5"
      style={{ borderLeftWidth: 3, borderLeftColor: color }}
    >
      <P className="text-[16px]" fontFamily="Rubik-SemiBold">
        {w.title}
      </P>
      {pain && w.level > 0 && (
        <View className="flex-row items-center gap-2">
          <View className="rounded-lg px-1.5 py-0.5" style={{ backgroundColor: `${color}33` }}>
            <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color }}>
              {`${w.level}/10`}
            </P>
          </View>
          {source && <P className="flex-1 text-[14px] text-[#e5e5ea]">{source}</P>}
        </View>
      )}
      <P className="text-[14px] text-[#a1a1a6]">{cardWhy(w, names)}</P>
      {chips.length > 0 && (
        <View className="flex-row flex-wrap gap-1.5 mt-0.5">
          {chips.map(c => (
            <View key={c} className="rounded-lg border border-[#3a3a39] bg-[#2c2c2b] px-2 py-1">
              <P className="text-[13px] text-[#e5e5ea]">{c}</P>
            </View>
          ))}
        </View>
      )}
      <View className="gap-2 mt-1.5">
        {label && <RealButton size="pill" title={label} onPress={onFix} />}
        {onEase && (
          <RealButton size="pill" variant="neutral" title={EASE_INSTEAD} onPress={onEase} />
        )}
        <RealButton size="pill" variant="neutral" title={keepLabel(w)} onPress={onKeep} />
      </View>
    </View>
  );
};
