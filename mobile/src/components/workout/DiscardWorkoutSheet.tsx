import React from "react";
import { View } from "react-native";
import { discardCopy } from "../../workout/discardCopy";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

/** Asks before deleting a workout, in the app's own sheet rather than a system dialog. */
export const DiscardWorkoutSheet = ({
  setCount,
  onCancel,
  onDiscard,
}: {
  setCount: number;
  onCancel: () => void;
  onDiscard: () => void;
}) => {
  const copy = discardCopy(setCount);
  return (
    <Sheet visible onClose={onCancel}>
      <View className="gap-1">
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          {copy.title}
        </P>
        <P className="text-[15px] text-[#a1a1a6]">{copy.body}</P>
      </View>
      <RealButton variant="danger" icon="trash-outline" title={copy.action} onPress={onDiscard} />
      <RealButton variant="neutral" title="Keep workout" onPress={onCancel} />
    </Sheet>
  );
};
