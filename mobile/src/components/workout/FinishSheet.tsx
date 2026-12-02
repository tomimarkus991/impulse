import Ionicons from "@expo/vector-icons/Ionicons";
import { differenceInMinutes } from "date-fns";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import {
  countPastAdds,
  finalCounts,
  finishWorkout,
  loadTemplateRefs,
  SessionDetail,
} from "../../db/workoutSession";
import { DiffLine, diffLineText, templateDiff } from "../../workout/templateDiff";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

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
  const [templateNames, setTemplateNames] = useState<Map<string, string>>(new Map());
  const [pastAdds, setPastAdds] = useState<Map<string, number>>(new Map());
  const [busy, setBusy] = useState(false);
  const current = detail;

  const name = (exerciseId: string) =>
    current.exercises.find(e => e.exerciseId === exerciseId)?.exercise.name ??
    templateNames.get(exerciseId) ??
    "Exercise";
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
    const addedIds = diff.flatMap(l => (l.type === "add" ? [l.exerciseId] : []));
    setPastAdds(await countPastAdds(current.workout.presetId, addedIds, current.workout.id));
    setTemplateNames(new Map(template.flatMap(t => (t.name ? [[t.exerciseId, t.name]] : []))));
    setLines(diff);
    setStep("template");
  };

  return (
    <Sheet visible onClose={onClose} tall locked={busy}>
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
          <RealButton variant="success" title="Finish" onPress={toTemplateStep} />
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
              <P className="flex-1 text-[17px]">
                {diffLineText(line, name(line.exerciseId), pastAdds.get(line.exerciseId))}
              </P>
            </Pressable>
          ))}
          <RealButton title="Done" onPress={() => finish(lines)} />
        </>
      )}
    </Sheet>
  );
};
