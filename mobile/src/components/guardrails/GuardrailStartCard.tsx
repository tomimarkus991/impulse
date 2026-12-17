import React from "react";
import { View } from "react-native";
import { cardTitle, cardWhy, fixButton, fixChips, keepLabel } from "../../workout/guardrails/copy";
import type { Watched } from "../../workout/guardrails/index";
import { P } from "../P";
import { SEVERITY_COLOR } from "./colors";
import {
  EaseInStrip,
  MassageStrip,
  PainStrip,
  StartCardShell,
  VolumeBars,
  WeekRun,
  type CardAction,
} from "./StartCardParts";

/**
 * A warning at the start of a workout (spec 1.3), in the shared start card: the fact, why in one
 * sentence, a strip of the user's own numbers for its rule, the green fix with what it does, and
 * a quiet keep link that opens the override sheet. A pain card also shows chips for every
 * exercise the fix touches (`easier`: an exercise's easier ladder step, for an ease back in), and
 * on a skip a grey "Ease back in" beside it (`ease`, the same exercises eased back in).
 */
export const GuardrailStartCard = ({
  warning: w,
  names,
  easier,
  now,
  onFix,
  ease,
  onKeep,
}: {
  warning: Watched;
  names: Map<string, string>;
  easier: Map<string, string>;
  now: Date;
  onFix: () => void;
  ease?: { warning: Watched; onPress: () => void };
  onKeep: () => void;
}) => {
  const color = SEVERITY_COLOR[w.severity];
  const fix = fixButton(w, names);
  const easeFix = ease ? fixButton(ease.warning, names) : null;
  const chips = w.rule === "pain" ? fixChips(w, names, easier) : [];
  // Easing back in is the kinder choice: it is the green one, the skip beside it grey
  const actions: CardAction[] = [
    ...(easeFix && ease ? [{ ...easeFix, onPress: ease.onPress, main: true }] : []),
    ...(fix ? [{ ...fix, onPress: onFix, main: !easeFix }] : []),
  ];
  return (
    <StartCardShell
      color={color}
      title={cardTitle(w)}
      text={cardWhy(w, names)}
      actions={actions}
      keep={keepLabel(w)}
      onKeep={onKeep}
    >
      {w.rule === "rampUp" && <EaseInStrip w={w} color={color} />}
      {w.rule === "volume" && <VolumeBars w={w} color={color} />}
      {w.rule === "deload" && <WeekRun weeks={w.level} color={color} />}
      {w.rule === "pain" && <PainStrip w={w} names={names} now={now} />}
      {w.rule === "massage" && <MassageStrip w={w} color={color} count={w.here?.length ?? 0} />}
      {chips.length > 0 && (
        <View className="flex-row flex-wrap gap-1.5 mb-1">
          {chips.map(c => (
            <View key={c} className="rounded-lg border border-[#3a3a39] bg-[#2c2c2b] px-2 py-1">
              <P className="text-[13px] text-[#e5e5ea]">{c}</P>
            </View>
          ))}
        </View>
      )}
    </StartCardShell>
  );
};
