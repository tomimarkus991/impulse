import { format } from "date-fns";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { ladderRows, ladderSpan } from "../../workout/progress/ladder";
import type { ProgressSet } from "../../workout/progress/types";
import { P } from "../P";

const NAME_W = "40%";
const ROW_H = 32;
const DOT = 7;

type Step = { id: string; name: string };

/**
 * One progression ladder, hardest step on top: a dot for each session on each step along one time
 * line, so moving up to a harder version shows even when its reps start lower. A row opens that
 * step's progress.
 */
export const LadderCard = ({
  steps,
  currentId,
  sets,
  now,
  onOpen,
}: {
  /** Easiest first; the last is the goal */
  steps: Step[];
  currentId: string;
  sets: ProgressSet[];
  now: Date;
  onOpen: (exerciseId: string) => void;
}) => {
  const [trackW, setTrackW] = useState(0);
  const rows = ladderRows(
    steps.map(s => s.id),
    sets
  );
  const span = ladderSpan(rows, now);
  const goal = steps.at(-1)!;
  const x = (iso: string) =>
    span ? ((Date.parse(iso) - span[0]) / (span[1] - span[0])) * (trackW - DOT) : 0;

  return (
    <View className="bg-[#2c2c2b] rounded-xl px-3 py-2.5">
      <P className="text-[12px] text-[#8e8e93] mb-1.5">Toward {goal.name}</P>
      {[...steps].reverse().map(step => {
        const row = rows.find(r => r.exerciseId === step.id)!;
        const current = step.id === currentId;
        return (
          <Pressable
            key={step.id}
            accessibilityRole="button"
            accessibilityLabel={`${step.name}, ${row.sessions.length} sessions`}
            disabled={current}
            onPress={() => onOpen(step.id)}
            className="flex-row items-center"
            style={{ height: ROW_H }}
          >
            <P
              className="text-[12px] pr-2"
              numberOfLines={2}
              // Colour in style: a colour class loses to P's own text colour
              style={{ width: NAME_W, color: current ? "#0A84FF" : "#E5E5E7" }}
              fontFamily={current ? "Rubik-SemiBold" : "Rubik-Regular"}
            >
              {step.name}
            </P>
            <View
              className="flex-1 justify-center"
              style={{ height: ROW_H }}
              onLayout={e => setTrackW(e.nativeEvent.layout.width)}
            >
              <View className="h-px bg-[#3a3a39]" />
              {trackW > 0 &&
                row.sessions.map(at => (
                  <View
                    key={at}
                    className="absolute rounded-full"
                    style={{
                      left: x(at),
                      width: DOT,
                      height: DOT,
                      backgroundColor: current ? "#0A84FF" : "#8e8e93",
                    }}
                  />
                ))}
            </View>
          </Pressable>
        );
      })}
      {span && (
        <View className="flex-row justify-between mt-1" style={{ marginLeft: NAME_W }}>
          <P className="text-[10px] text-[#6b6b6e]">{format(new Date(span[0]), "MMM yyyy")}</P>
          <P className="text-[10px] text-[#6b6b6e]">Today</P>
        </View>
      )}
    </View>
  );
};
