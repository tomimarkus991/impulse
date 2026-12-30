import { format } from "date-fns";
import React from "react";
import { Pressable, View } from "react-native";
import { fixLabel, headline, LIGHTER_WEEK_EFFECT, numbers, why } from "../../workout/guardrails/copy";
import type { Watched } from "../../workout/guardrails/index";
import { EASE_STEPS } from "../../workout/guardrails/types";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { SEVERITY_COLOR } from "./colors";

/** A fix already running: "Easing in · next workout at 80%", "Lighter week until 15 Dec" */
const activeLine = (w: Watched) => {
  const fix = w.action?.fix;
  if (fix?.kind === "easeIn") {
    const pct = fix.step < EASE_STEPS.length ? EASE_STEPS[fix.step] * 100 : 100;
    return `Easing in · next workout at ${pct}%`;
  }
  if (fix?.kind === "deload") return `Lighter week until ${format(new Date(fix.until), "d MMM")}`;
  return "Applied to your workout";
};

/**
 * The warning page's top card (spec 1.2): headline in the severity colour, the user's numbers, why
 * it matters, then the fix and Dismiss, or the queued fix with Undo
 */
export const WarningTopCard = ({
  warning: w,
  names,
  day,
  later,
  onFix,
  onDismiss,
  onRemoved,
  onUndo,
}: {
  warning: Watched;
  names: Map<string, string>;
  /** The planned day the fix lands on ("Tuesday"), or null for "next workout" */
  day: string | null;
  /** Under the buttons: the choice can wait for the workout (planDays.laterLine) */
  later: string | null;
  onFix: () => void;
  onDismiss: () => void;
  /** Dropped out only: the user took it out on purpose */
  onRemoved: () => void;
  onUndo: () => void;
}) => {
  const color = SEVERITY_COLOR[w.severity];
  const label = fixLabel(w, names, false, day);
  return (
    <View
      className="rounded-[18px] bg-[#222221] p-4 gap-2"
      style={{ borderLeftWidth: 3, borderLeftColor: color }}
    >
      <P className="text-[17px]" style={{ color }} fontFamily="Rubik-SemiBold">
        {headline(w)}
      </P>
      <P className="text-[15px]" style={{ color: "#e5e5ea" }}>
        {numbers(w)}
      </P>
      <P className="text-[14px] text-[#a1a1a6]">{why(w)}</P>
      {w.state === "queued" ? (
        <View className="flex-row items-center gap-1 mt-2">
          <P className="text-[15px] text-[#a1a1a6]">Queued for {day ?? "next workout"} ·</P>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo the queued fix"
            hitSlop={10}
            onPress={onUndo}
            className="active:opacity-60"
          >
            <P className="text-[15px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
              Undo
            </P>
          </Pressable>
        </View>
      ) : w.state === "active" ? (
        <P className="text-[15px] text-[#a1a1a6] mt-2">{activeLine(w)}</P>
      ) : (
        <View className="gap-1 mt-2">
          {label && <RealButton variant="success" title={label} onPress={onFix} />}
          {w.rule === "deload" && (
            <P className="text-[13px] text-[#8e8e93] text-center">{LIGHTER_WEEK_EFFECT}</P>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={onDismiss}
            className="items-center py-3 active:opacity-60"
          >
            <P className="text-[15px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
              Dismiss for 7 days
            </P>
          </Pressable>
          {w.rule === "droppedOut" && (
            <Pressable
              accessibilityRole="button"
              onPress={onRemoved}
              className="items-center py-3 active:opacity-60"
            >
              <P className="text-[15px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
                {w.key.startsWith("droppedOut:pattern:")
                  ? "I've stopped training this"
                  : "I've removed this exercise"}
              </P>
            </Pressable>
          )}
          {later && <P className="text-[13px] text-[#8e8e93] text-center">{later}</P>}
        </View>
      )}
    </View>
  );
};
