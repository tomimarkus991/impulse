import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { SessionExercise } from "../../db/workoutSession";
import { P } from "../P";
import { Field } from "../ui/Field";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

type Mode = "menu" | "skip" | "note" | "remove";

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
 * A card's ••• actions in one sheet: Skip (optional reason), Edit note, Remove from workout.
 * The follow-up steps stay in the same sheet, so no second modal or alert opens over a closing one.
 */
export const ExerciseMenuSheet = ({
  we,
  onSkip,
  onNote,
  onRemove,
  onClose,
}: {
  we: SessionExercise;
  onSkip: (reason: string) => void;
  onNote: (note: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) => {
  const [mode, setMode] = useState<Mode>("menu");
  const [text, setText] = useState("");
  const name = we.exercise.name;

  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold" numberOfLines={2}>
        {mode === "skip" ? `Skip ${name}` : mode === "remove" ? `Remove ${name}?` : name}
      </P>
      {mode === "menu" && (
        <View className="gap-2">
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
