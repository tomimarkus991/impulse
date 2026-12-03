import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import type { SelectExercise } from "../../db/types";
import type { SessionExercise } from "../../db/workoutSession";
import { laddersFor } from "../../workout/progressions";
import { ProgressionLadder } from "../exercises/ProgressionLadder";
import { P } from "../P";
import { Field } from "../ui/Field";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

type Mode = "menu" | "skip" | "note" | "remove" | "step";

const Item = ({
  icon,
  label,
  destructive,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  destructive?: boolean;
  onPress: () => void;
}) => {
  const [pressed, setPressed] = useState(false);
  const color = destructive ? "#ff6961" : "#E5E5E7";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      <View
        className="flex-row items-center gap-3 px-4 h-[52px] rounded-[14px]"
        style={{ backgroundColor: pressed ? "#3a3a39" : "#2c2c2b" }}
      >
        <Ionicons name={icon} size={20} color={color} />
        <P className="text-base" fontFamily="Rubik-Medium" style={{ color }}>
          {label}
        </P>
      </View>
    </Pressable>
  );
};

/**
 * A card's ••• actions in one sheet: Change step (on a progression), Skip (optional reason),
 * Edit note, Remove from workout.
 * The follow-up steps stay in the same sheet, so no second modal or alert opens over a closing one.
 */
export const ExerciseMenuSheet = ({
  we,
  exercises,
  onChangeStep,
  onSkip,
  onNote,
  onRemove,
  onClose,
}: {
  we: SessionExercise;
  /** Every exercise, to find the steps of its progression */
  exercises: SelectExercise[];
  onChangeStep: (exercise: SelectExercise) => void;
  onSkip: (reason: string) => void;
  onNote: (note: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) => {
  const [mode, setMode] = useState<Mode>("menu");
  const [text, setText] = useState("");
  const name = we.exercise.name;
  const current = exercises.find(e => e.id === we.exerciseId);
  const ladders = useMemo(
    () => (current ? laddersFor(current, exercises) : []),
    [current, exercises]
  );

  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold" numberOfLines={2}>
        {mode === "skip"
          ? `Skip ${name}`
          : mode === "remove"
            ? `Remove ${name}?`
            : mode === "step"
              ? "Change step"
              : name}
      </P>
      {mode === "menu" && (
        <View className="gap-2">
          {ladders.length > 0 && (
            <Item icon="trending-up-outline" label="Change step" onPress={() => setMode("step")} />
          )}
          {we.status !== "skipped" && (
            <Item
              icon="play-skip-forward-outline"
              label="Skip"
              onPress={() => {
                setText("");
                setMode("skip");
              }}
            />
          )}
          <Item
            icon="create-outline"
            label="Edit note"
            onPress={() => {
              setText(we.note ?? "");
              setMode("note");
            }}
          />
          <Item
            icon="trash-outline"
            label="Remove from workout"
            destructive
            onPress={() => (we.sets.length ? setMode("remove") : onRemove())}
          />
        </View>
      )}
      {(mode === "skip" || mode === "note") && (
        <>
          <Field
            label={mode === "skip" ? "Reason (optional)" : "Note"}
            value={text}
            onChangeText={setText}
            autoFocus
            multiline
          />
          <RealButton
            title={mode === "skip" ? "Skip" : "Save"}
            onPress={() => (mode === "skip" ? onSkip(text) : onNote(text))}
          />
        </>
      )}
      {mode === "step" && ladders.length > 0 && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            {we.sets.length
              ? `Easier or harder, for this workout. Its ${we.sets.length} confirmed ${we.sets.length === 1 ? "set moves" : "sets move"} to the step you pick.`
              : "Easier or harder, for this workout."}
          </P>
          {ladders.map(ladder => (
            <View key={ladder.goal.id} className="gap-1.5">
              {ladders.length > 1 && (
                <P className="text-[13px] text-[#8e8e93]" fontFamily="Rubik-Medium">
                  Toward {ladder.goal.name}
                </P>
              )}
              <ProgressionLadder
                steps={ladder.steps}
                index={ladder.index}
                onPick={e => (e.id === we.exerciseId ? onClose() : onChangeStep(e))}
              />
            </View>
          ))}
        </>
      )}
      {mode === "remove" && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            Its {we.sets.length} confirmed {we.sets.length === 1 ? "set is" : "sets are"} deleted.
            The template stays as it is.
          </P>
          <RealButton variant="danger" title="Remove" onPress={onRemove} />
        </>
      )}
    </Sheet>
  );
};
