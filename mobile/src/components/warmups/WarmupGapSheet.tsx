import React from "react";
import { View } from "react-native";
import type { SelectExercise } from "../../db/types";
import type { WarmupDrill } from "../../workout/readyWarmups";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { WARMUP_ORANGE } from "./ReadyWarmupCard";
import { drillTarget } from "./ReadyWarmupSheet";

/** The gap line's drills, each with its picture and target, and the line's Add */
export const WarmupGapSheet = ({
  line,
  drills,
  byId,
  addTitle,
  onAdd,
  onClose,
}: {
  line: string;
  drills: WarmupDrill[];
  byId: Map<string, SelectExercise>;
  addTitle: string;
  onAdd: () => void;
  onClose: () => void;
}) => (
  <Sheet visible onClose={onClose}>
    <P className="text-xl" fontFamily="Rubik-SemiBold">
      {line}
    </P>
    <View>
      {drills.map(drill => {
        const exercise = byId.get(drill.exerciseId);
        if (!exercise) return null;
        return (
          <View
            key={drill.exerciseId}
            className="flex-row items-center gap-3 py-2"
            style={{ borderTopWidth: 1, borderTopColor: "#2c2c2e" }}
          >
            <View className="overflow-hidden rounded-[10px]" style={{ width: 48 }}>
              <Picture exercise={exercise} shape="square" />
            </View>
            <P className="flex-1 text-[16px] text-white" numberOfLines={2}>
              {exercise.name}
            </P>
            <P className="text-[14px] text-[#a1a1a6]">{drillTarget(drill, exercise)}</P>
          </View>
        );
      })}
    </View>
    <RealButton icon="add" color={WARMUP_ORANGE} title={addTitle} onPress={onAdd} />
  </Sheet>
);
