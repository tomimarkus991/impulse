import React from "react";
import { Pressable, View } from "react-native";
import { eventDetail, eventValue } from "../../workout/progress/format";
import type { ProgressEvent } from "../../workout/progress/records";
import type { ExerciseSetting } from "../../workout/settings";
import { P } from "../P";
import { Chevron } from "./parts";

/** One timeline row: a yellow dot and PR badge for a PR, a purple dot and badge for a first. */
export const LatestRow = ({
  event: e,
  name,
  settings,
  bandNames,
  now,
  onOpen,
}: {
  event: ProgressEvent;
  name: string;
  /** The exercise's settings, for a setting PR's text */
  settings: ExerciseSetting[];
  bandNames: Map<string, string>;
  now: Date;
  onOpen: (exerciseId: string) => void;
}) => {
  const pr = e.type === "pr";
  const badge = pr ? "PR" : e.type === "first" ? "FIRST" : "NO BAND";
  const colour = pr ? "#FFD60A" : "#BF5AF2";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(e.exerciseId)}
      className="flex-row items-center gap-2 mb-3"
    >
      <View
        className="absolute size-3 rounded-full"
        style={{ left: -21, top: 4, backgroundColor: colour }}
      />
      <View className="flex-1">
        <View className="flex-row flex-wrap items-center gap-1.5">
          <P className="text-[15px] shrink" fontFamily="Rubik-Medium">
            {name} · {eventValue(e, bandNames, settings)}
          </P>
          <View className="border rounded-md px-1.5" style={{ borderColor: colour }}>
            {/* Colour in style: a colour class loses to P's own text colour */}
            <P className="text-[11px]" style={{ color: colour }} fontFamily="Rubik-Medium">
              {badge}
            </P>
          </View>
        </View>
        <P className="text-[13px] text-[#8e8e93]">{eventDetail(e, now)}</P>
      </View>
      <Chevron />
    </Pressable>
  );
};

/** The left line the timeline's dots sit on. */
export const Timeline = ({ children }: { children: React.ReactNode }) => (
  <View className="border-l-2 border-[#3a3a39] ml-1.5 pl-3.5">{children}</View>
);
