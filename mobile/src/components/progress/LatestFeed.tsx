import { router } from "expo-router";
import React from "react";
import { Pressable, View } from "react-native";
import { eventDetail, eventValue } from "../../workout/progress/format";
import type { ProgressEvent } from "../../workout/progress/records";
import type { ProgressExercise } from "../../workout/progress/types";
import { P } from "../P";
import { Chevron, Label } from "./parts";

/** One timeline row: a yellow dot for a PR, a purple dot and badge for a first. */
export const LatestRow = ({
  event: e,
  name,
  bandNames,
  now,
  onOpen,
}: {
  event: ProgressEvent;
  name: string;
  bandNames: Map<string, string>;
  now: Date;
  onOpen: (exerciseId: string) => void;
}) => {
  const pr = e.type === "pr";
  const badge = e.type === "first" ? "FIRST" : e.type === "no_band" ? "NO BAND" : null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(e.exerciseId)}
      className="flex-row items-center gap-2 mb-3"
    >
      <View
        className="absolute size-3 rounded-full"
        style={{ left: -21, top: 4, backgroundColor: pr ? "#FFD60A" : "#BF5AF2" }}
      />
      <View className="flex-1">
        <View className="flex-row flex-wrap items-center gap-1.5">
          <P className="text-[15px] shrink" fontFamily="Rubik-Medium">
            {name} · {eventValue(e, bandNames)}
          </P>
          {badge && (
            <View className="border border-[#BF5AF2] rounded-md px-1.5">
              {/* Colour in style: a colour class loses to P's own text colour */}
              <P className="text-[11px]" style={{ color: "#BF5AF2" }} fontFamily="Rubik-Medium">
                {badge}
              </P>
            </View>
          )}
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

/** The tab's Latest section: the newest PR and first events, with "See all". */
export const LatestFeed = ({
  events,
  exercises,
  bandNames,
  now,
  onOpen,
  limit,
}: {
  events: ProgressEvent[];
  exercises: Map<string, ProgressExercise>;
  bandNames: Map<string, string>;
  now: Date;
  onOpen: (exerciseId: string) => void;
  limit?: number;
}) => {
  const shown = events.filter(e => exercises.has(e.exerciseId)).slice(0, limit);
  if (!shown.length) return null;
  return (
    <View>
      <Label
        left="Latest"
        right={
          <Pressable
            accessibilityRole="link"
            hitSlop={8}
            onPress={() => router.push("/progress/latest")}
          >
            <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
              See all
            </P>
          </Pressable>
        }
      />
      <Timeline>
        {shown.map(e => (
          <LatestRow
            key={e.setId}
            event={e}
            name={exercises.get(e.exerciseId)!.name}
            bandNames={bandNames}
            now={now}
            onOpen={onOpen}
          />
        ))}
      </Timeline>
    </View>
  );
};
