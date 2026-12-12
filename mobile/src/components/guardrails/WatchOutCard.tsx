import React from "react";
import { Pressable, View } from "react-native";
import { stateLabel } from "../../workout/guardrails/copy";
import type { Watched } from "../../workout/guardrails/index";
import { P } from "../P";
import { Chevron, Label } from "../progress/parts";
import { SEVERITY_COLOR } from "./colors";

/**
 * The Progress tab's "Watch out · N" (spec 1.1): one row per warning, most severe first. A
 * start-only warning (pain felt months ago) asks at the workout only.
 */
export const WatchOutCard = ({
  watched: all,
  onOpen,
}: {
  watched: Watched[];
  onOpen: (key: string) => void;
}) => {
  const watched = all.filter(w => !w.startOnly);
  if (!watched.length) return null;
  return (
    <View>
      <Label left={`Watch out · ${watched.length}`} />
      <View className="rounded-[18px] bg-[#222221] p-3">
        {watched.map((w, i) => {
          const state = stateLabel(w);
          return (
            <Pressable
              key={w.key}
              accessibilityRole="button"
              accessibilityLabel={`${w.title}. ${w.reason}${state ? `. ${state}` : ""}`}
              onPress={() => onOpen(w.key)}
              className={`flex-row items-center gap-2.5 active:opacity-60 ${i > 0 ? "mt-3 pt-3 border-t border-[#2c2c2b]" : ""}`}
            >
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 3.5,
                  backgroundColor: SEVERITY_COLOR[w.severity],
                }}
              />
              <View className="flex-1">
                <P className="text-[15px]" fontFamily="Rubik-SemiBold" numberOfLines={1}>
                  {w.title}
                </P>
                <P className="text-[13px] text-[#a1a1a6]" numberOfLines={1}>
                  {w.reason}
                </P>
              </View>
              {state && (
                <P className="text-[13px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
                  {state}
                </P>
              )}
              <Chevron />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};
