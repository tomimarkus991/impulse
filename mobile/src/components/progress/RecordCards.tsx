import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { eventValue, oneRmText } from "../../workout/progress/format";
import type { ProgressEvent } from "../../workout/progress/records";
import type { ProgressExercise } from "../../workout/progress/types";
import { P } from "../P";
import { Chevron, Label } from "./parts";

/**
 * "Records · main lifts" (spec 1.1): a sideways row with each main lift's newest PR or first,
 * newest first, and "See all" for every exercise's events.
 */
export const RecordCards = ({
  events,
  exercises,
  bandNames,
  estimates,
  main,
  highlight,
  onOpen,
  onSeeAll,
}: {
  events: ProgressEvent[];
  exercises: Map<string, ProgressExercise>;
  bandNames: Map<string, string>;
  /** Each exercise's best estimated 1RM in kg (added kg for a bodyweight exercise); none, no tag */
  estimates: Map<string, number>;
  /** Main-lift exercise ids (spec 2.1) */
  main: Set<string>;
  /** The New PR card's workout id: its records get a yellow outline */
  highlight: string | null;
  onOpen: (exerciseId: string) => void;
  onSeeAll: () => void;
}) => {
  // Events are newest first, so the first one per exercise is its newest
  const seen = new Set<string>();
  const newest = events.filter(e => {
    if (!main.has(e.exerciseId)) return false;
    if (seen.has(e.exerciseId) || !exercises.has(e.exerciseId)) return false;
    seen.add(e.exerciseId);
    return true;
  });
  // With no main-lift records the label stays, so See all is still reachable
  if (!events.length) return null;

  return (
    <View>
      <Label
        left="Records · main lifts"
        right={
          <Pressable accessibilityRole="link" hitSlop={8} onPress={onSeeAll}>
            <P className="text-[13px]" style={{ color: "#0A84FF", letterSpacing: 0.8 }}>
              See all ›
            </P>
          </Pressable>
        }
      />
      {newest.length > 0 && (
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
              style={
                e.workoutId === highlight ? { borderWidth: 1.5, borderColor: "#FFD60A" } : undefined
              }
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
                  {eventValue(e, bandNames, exercises.get(e.exerciseId)!.settings ?? [])}
                </P>
                {estimates.has(e.exerciseId) && (
                  <View
                    className="self-start mt-1.5 px-1.5 py-0.5"
                    style={{ backgroundColor: "#3a3a39", borderRadius: 6 }}
                  >
                    <P className="text-[11px]" style={{ color: "#c8c8c6" }} numberOfLines={1}>
                      Max for 1 rep ≈{" "}
                      {oneRmText(
                        estimates.get(e.exerciseId)!,
                        exercises.get(e.exerciseId)!.loadStyle
                      )}
                    </P>
                  </View>
                )}
              </View>
              <Chevron />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
};
