import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Pressable, View } from "react-native";
import { bestText, eventValue, when } from "../../workout/progress/format";
import type { ProgressEvent } from "../../workout/progress/records";
import type { ExerciseSetting } from "../../workout/settings";
import type { ProgressExercise } from "../../workout/progress/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";

const YELLOW = "#FFD60A";
const MAX = 3;

/** "was +22.5 kg · 3 weeks ago" from the event's previous best (spec 2.4) */
const wasText = (
  e: ProgressEvent,
  names: Map<string, string>,
  settings: ExerciseSetting[],
  now: Date
) => {
  if (!e.prev) return null;
  // NO BAND: "was Red + Green" — the date of the old band says little
  if (e.type === "no_band") return `was ${bestText("band", e.prev.best, names, settings)}`;
  return `was ${bestText(e.kind!, e.prev.best, names, settings)} · ${when(e.prev.at, now)}`;
};

/** The New PR card at the top of the tab (spec 1.4) */
export const NewPrCard = ({
  events,
  exercises,
  bandNames,
  now,
  onOpen,
  onMore,
  onClose,
}: {
  events: ProgressEvent[];
  exercises: Map<string, ProgressExercise>;
  bandNames: Map<string, string>;
  now: Date;
  onOpen: (exerciseId: string) => void;
  onMore: () => void;
  onClose: () => void;
}) => {
  const known = events.filter(e => exercises.has(e.exerciseId));
  const shown = known.slice(0, MAX);
  if (!shown.length) return null;
  const more = known.length - shown.length;
  return (
    <LinearGradient
      colors={["#3a3000", "#222221"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.8, y: 0.8 }}
      style={{ borderRadius: 18, padding: 14, borderWidth: 1, borderColor: "#FFD60A55" }}
    >
      <View className="flex-row items-center justify-between">
        <P
          className="text-[13px]"
          style={{ color: YELLOW, letterSpacing: 0.8 }}
          fontFamily="Rubik-SemiBold"
        >
          🏆 NEW PR
        </P>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={10}
          onPress={onClose}
        >
          <Icon name="close" size={18} color="#8e8e93" />
        </Pressable>
      </View>
      {shown.map((e, i) => {
        const settings = exercises.get(e.exerciseId)!.settings ?? [];
        const was = wasText(e, bandNames, settings, now);
        return (
          <Pressable
            key={e.exerciseId}
            accessibilityRole="button"
            onPress={() => onOpen(e.exerciseId)}
            className={`active:opacity-60 ${i > 0 ? "mt-3 pt-3 border-t border-[#FFD60A33]" : "mt-1.5"}`}
          >
            <P className="text-[17px]" fontFamily="Rubik-SemiBold">
              {exercises.get(e.exerciseId)!.name}
            </P>
            <P className="text-[30px]" style={{ color: YELLOW }} fontFamily="Rubik-Bold">
              {eventValue(e, bandNames, settings)}
            </P>
            {was && <P className="text-[13px] text-[#a1a1a6]">{was}</P>}
          </Pressable>
        );
      })}
      {more > 0 && (
        <Pressable accessibilityRole="link" onPress={onMore} className="mt-3 active:opacity-60">
          <P className="text-[13px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
            {`+${more} more`}
          </P>
        </Pressable>
      )}
    </LinearGradient>
  );
};
