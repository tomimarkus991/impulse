import React from "react";
import { View } from "react-native";
import { finalCounts, type SessionDetail } from "../../db/workoutSession";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

/** "Dips", "Dips and Front lever", "Dips, Rows and Front lever" */
const listNames = (names: string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");

/**
 * Asks before ending the workout, in the app's own sheet rather than a system dialog, and names
 * the planned exercises that have no set yet, since ending marks them skipped.
 */
export const EndWorkoutSheet = ({
  detail,
  onCancel,
  onEnd,
}: {
  detail: SessionDetail;
  onCancel: () => void;
  onEnd: () => void;
}) => {
  const final = new Map(finalCounts(detail).map(c => [c.id, c.status]));
  const undone = detail.exercises
    .filter(we => we.status !== "skipped" && final.get(we.id) === "skipped")
    .map(we => we.exercise.name);

  return (
    <Sheet visible onClose={onCancel}>
      <View className="gap-1">
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          End workout?
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          {undone.length
            ? `${listNames(undone)} ${undone.length > 1 ? "aren't" : "isn't"} done and will be marked skipped.`
            : "The clock stops and you'll see how it went."}
        </P>
      </View>
      <RealButton variant="success" icon="checkmark" title="End workout" onPress={onEnd} />
      <RealButton variant="neutral" title="Keep going" onPress={onCancel} />
    </Sheet>
  );
};
