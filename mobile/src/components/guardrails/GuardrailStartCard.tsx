import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { cardTitle, cardWhy, fixButton, fixChips, keepLabel } from "../../workout/guardrails/copy";
import type { Watched } from "../../workout/guardrails/index";
import { leaveOut } from "../../workout/guardrails/startCards";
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
 * on a skip a grey "Ease back in" beside it (`ease`, the same exercises eased back in). Its chips
 * start ticked; an unticked one is left out of the fix, and the buttons count what they fix.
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
  /** The warning with the unticked chips left out */
  onFix: (w: Watched) => void;
  ease?: { warning: Watched; onPress: (w: Watched) => void };
  onKeep: () => void;
}) => {
  const color = SEVERITY_COLOR[w.severity];
  const [out, setOut] = useState<Set<string>>(new Set());
  const fix = fixButton(w, names);
  const easeFix = ease ? fixButton(ease.warning, names) : null;
  const chips = w.rule === "pain" ? fixChips(w, names, easier) : [];
  const picked = chips.filter(c => !out.has(c.id)).length;
  // A count only when some are left out: all ticked reads as before
  const counted = (label: string) => (out.size && picked ? `${label} ${picked}` : label);
  const toggle = (id: string) =>
    setOut(o => (o.has(id) ? new Set([...o].filter(x => x !== id)) : new Set([...o, id])));
  // Easing back in is the kinder choice: it is the green one, the skip beside it grey
  const actions: CardAction[] = [
    ...(easeFix && ease
      ? [
          {
            ...easeFix,
            label: counted(easeFix.label),
            onPress: () => ease.onPress(leaveOut(ease.warning, out)),
            main: true,
            disabled: chips.length > 0 && picked === 0,
          },
        ]
      : []),
    ...(fix
      ? [
          {
            ...fix,
            label: counted(fix.label),
            onPress: () => onFix(leaveOut(w, out)),
            main: !easeFix,
            disabled: chips.length > 0 && picked === 0,
          },
        ]
      : []),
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
      {chips.length > 1 && (
        <P className="text-[12px] text-[#8e8e93]">Tap one to leave it as it is.</P>
      )}
      {chips.length > 0 && (
        <View className="flex-row flex-wrap gap-1.5 mb-1">
          {chips.map(c => {
            const on = !out.has(c.id);
            return (
              <Pressable
                key={c.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={on ? c.text : `${c.name}, left as it is`}
                // One chip alone is the whole fix: Keep all is its way out
                disabled={chips.length < 2}
                onPress={() => toggle(c.id)}
                className="flex-row items-center gap-1 rounded-lg border px-2 py-1 active:opacity-70"
                style={
                  on
                    ? { borderColor: color, backgroundColor: `${color}26` }
                    : { borderColor: "#3a3a39" }
                }
              >
                {chips.length > 1 && (
                  <P
                    className="text-[13px]"
                    fontFamily="Rubik-Bold"
                    style={{ color: on ? color : "#8e8e93" }}
                  >
                    {on ? "✓" : "○"}
                  </P>
                )}
                <P className={`text-[13px] ${on ? "text-[#e5e5ea]" : "text-[#8e8e93]"}`}>
                  {on ? c.text : c.name}
                </P>
              </Pressable>
            );
          })}
        </View>
      )}
    </StartCardShell>
  );
};
