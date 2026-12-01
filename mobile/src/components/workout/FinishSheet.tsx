import Ionicons from "@expo/vector-icons/Ionicons";
import { differenceInMinutes } from "date-fns";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import {
  finalCounts,
  finishWorkout,
  loadTemplateRefs,
  SessionDetail,
} from "../../db/workoutSession";
import { DiffLine, templateDiff } from "../../workout/templateDiff";
import { P } from "../P";
import { Sheet } from "../ui/Sheet";

const lineText = (line: DiffLine, name: (exerciseId: string) => string) =>
  line.type === "add"
    ? `Add ${name(line.exerciseId)} to template`
    : line.type === "remove"
      ? `Remove ${name(line.exerciseId)} from template`
      : `${name(line.exerciseId)}: ${line.from} → ${line.to} sets`;

export const FinishSheet = ({
  detail,
  onClose,
  onFinished,
}: {
  detail: SessionDetail;
  onClose: () => void;
  onFinished: () => void;
}) => {
  const [step, setStep] = useState<"summary" | "template">("summary");
  const [lines, setLines] = useState<DiffLine[]>([]);
  const [busy, setBusy] = useState(false);
  const current = detail;

  const name = (exerciseId: string) =>
    current.exercises.find(e => e.exerciseId === exerciseId)?.exercise.name ?? "Exercise";
  const minutes = differenceInMinutes(new Date(), new Date(current.workout.startedAt));
  // Final statuses in memory; nothing is written until finishWorkout
  const counts = finalCounts(current);

  const finish = (chosen: DiffLine[]) => {
    if (busy) return; // a double tap would add template items twice
    setBusy(true);
    finishWorkout(current, chosen);
    onFinished();
  };

  const toTemplateStep = async () => {
    // No preset means no template to update (finishWorkout would ignore the lines)
    if (current.workout.presetId == null) return finish([]);
    const template = await loadTemplateRefs(current.workout.presetId);
    const diff = templateDiff(template, counts);
    if (diff.length === 0) return finish([]);
    setLines(diff);
    setStep("template");
  };

  return (
    <Sheet visible onClose={onClose} tall>
      {step === "summary" ? (
        <>
          <P className="text-xl" fontFamily="Rubik-SemiBold">
            Finish workout
          </P>
          <P className="text-[#a1a1a6]">{minutes} min</P>
          {current.exercises.map(we => {
            const c = counts.find(x => x.id === we.id)!;
            const skipped = c.status === "skipped";
            return (
              <View key={we.id} className="flex-row justify-between">
                <P className="flex-1 text-[17px]" style={{ opacity: skipped ? 0.5 : 1 }}>
                  {we.exercise.name}
                </P>
                <P className="text-[17px] text-[#a1a1a6]">
                  {skipped
                    ? "skipped"
                    : `${c.workSets}${we.plannedSets ? ` / ${we.plannedSets}` : ""} sets`}
                </P>
              </View>
            );
          })}
          {current.workout.note && <P className="text-[#a1a1a6]">{current.workout.note}</P>}
          <Pressable
            onPress={toTemplateStep}
            className="items-center justify-center h-[52px] rounded-[14px] bg-[#14532d]"
          >
            <P className="text-base text-white" fontFamily="Rubik-SemiBold">
              Finish
            </P>
          </Pressable>
        </>
      ) : (
        <>
          <P className="text-xl" fontFamily="Rubik-SemiBold">
            Update the template?
          </P>
          {lines.map((line, i) => (
            <Pressable
              key={i}
              onPress={() =>
                setLines(ls => ls.map((l, j) => (j === i ? { ...l, checked: !l.checked } : l)))
              }
              className="flex-row items-center gap-3 min-h-[48px]"
            >
              <Ionicons
                name={line.checked ? "checkbox" : "square-outline"}
                size={24}
                color={line.checked ? "#0A84FF" : "#8e8e93"}
              />
              <P className="flex-1 text-[17px]">{lineText(line, name)}</P>
            </Pressable>
          ))}
          <Pressable
            onPress={() => finish(lines)}
            className="items-center justify-center h-[52px] rounded-[14px] bg-primary"
          >
            <P className="text-base text-white" fontFamily="Rubik-SemiBold">
              Done
            </P>
          </Pressable>
        </>
      )}
    </Sheet>
  );
};
