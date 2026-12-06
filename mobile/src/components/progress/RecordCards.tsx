import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { eventValue } from "../../workout/progress/format";
import type { ProgressEvent } from "../../workout/progress/records";
import type { ProgressExercise } from "../../workout/progress/types";
import { P } from "../P";
import { Chevron } from "./parts";

/** A sideways row with each exercise's newest PR or first, newest first. */
export const RecordCards = ({
  events,
  exercises,
  bandNames,
  onOpen,
}: {
  events: ProgressEvent[];
  exercises: Map<string, ProgressExercise>;
  bandNames: Map<string, string>;
  onOpen: (exerciseId: string) => void;
}) => {
  // Events are newest first, so the first one per exercise is its newest
  const seen = new Set<string>();
  const newest = events.filter(e => {
    if (seen.has(e.exerciseId) || !exercises.has(e.exerciseId)) return false;
    seen.add(e.exerciseId);
    return true;
  });
  if (!newest.length) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="-mx-4"
      contentContainerClassName="px-4"
    >
      {newest.map(e => (
        <Pressable
          key={e.exerciseId}
          accessibilityRole="button"
          onPress={() => onOpen(e.exerciseId)}
          className="flex-row items-center bg-[#2c2c2b] rounded-xl px-3 py-2.5 mr-2 min-w-[130px] gap-3"
        >
          {/* At least its text's width, so a long value isn't cut off; grows so the chevron sits at the right */}
          <View className="grow">
            <P className="text-[14px]" fontFamily="Rubik-Medium" numberOfLines={1}>
              {exercises.get(e.exerciseId)!.name}
            </P>
            <P
              className="text-[20px] mt-1"
              // Colour in style: a colour class loses to P's own text colour
              style={{ color: "#FFD60A" }}
              fontFamily="Rubik-SemiBold"
              numberOfLines={1}
            >
              {eventValue(e, bandNames)}
            </P>
          </View>
          <Chevron />
        </Pressable>
      ))}
    </ScrollView>
  );
};
