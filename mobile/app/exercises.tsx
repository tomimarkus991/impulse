import React, { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ExerciseForm } from "../src/components/exercises/ExerciseForm";
import { ExercisePicker } from "../src/components/exercises/ExercisePicker";
import { AskSheet } from "../src/components/ui/AskSheet";
import { RealButton } from "../src/components/ui/RealButton";
import { ScreenHeader } from "../src/components/ui/ScreenHeader";
import { Sheet } from "../src/components/ui/Sheet";
import {
  createExercise,
  ExerciseInput,
  loadExercises,
  removeExercise,
  updateExercise,
} from "../src/db/exercises";
import { isPersonal } from "../src/db/seed/library";
import type { SelectExercise } from "../src/db/types";

/** The screen's bg-background, so the picker's panels blend into it */
const SCREEN_COLOR = "#151514";

export default function ExercisesScreen() {
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [editing, setEditing] = useState<SelectExercise | { newName: string } | null>(null);
  // Closes the picker's info or filter panel, so the back arrow goes back to the list first
  const pickerBack = useRef<(() => boolean) | null>(null);

  const reload = useCallback(async () => setExercises(await loadExercises()), []);
  useEffect(() => {
    reload();
  }, [reload]);

  const isNew = editing !== null && "newName" in editing;

  const save = async (input: ExerciseInput) => {
    if (!editing) return;
    // Narrow in the condition itself; a separate boolean doesn't narrow `editing`
    if ("newName" in editing) await createExercise(input);
    else await updateExercise(editing.id, { ...input, archived: false });
    setEditing(null);
    reload();
  };

  const [askRemove, setAskRemove] = useState<SelectExercise | null>(null);
  const remove = async (exercise: SelectExercise) => {
    setAskRemove(null);
    await removeExercise(exercise.id);
    setEditing(null);
    reload();
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader
        title="Exercises"
        onBack={() => pickerBack.current?.() ?? false}
        right={
          <RealButton
            size="pill"
            icon="add"
            title="New"
            accessibilityLabel="New exercise"
            onPress={() => setEditing({ newName: "" })}
          />
        }
      />
      <View className="flex-1 px-5 pt-3">
        <ExercisePicker
          exercises={exercises}
          includeArchived
          background={SCREEN_COLOR}
          backRef={pickerBack}
          // Tapping a card shows its details. Users edit their own exercises; the library's owner
          // edits the library from a development build
          onEdit={setEditing}
          canEdit={e => __DEV__ || isPersonal(e.id)}
          onCreate={name => setEditing({ newName: name })}
        />
      </View>
      <Sheet visible={editing !== null} onClose={() => setEditing(null)} tall>
        {editing !== null && (
          <ExerciseForm
            initial={isNew ? undefined : (editing as SelectExercise)}
            initialName={isNew ? (editing as { newName: string }).newName : ""}
            onSave={save}
            onCancel={() => setEditing(null)}
            onRemove={isNew ? undefined : () => setAskRemove(editing as SelectExercise)}
            onPhotoChanged={reload}
          />
        )}
      </Sheet>
      {askRemove && (
        <AskSheet
          title={`Remove ${askRemove.name}?`}
          body="If it has history it is archived instead, and old workouts keep it."
          onCancel={() => setAskRemove(null)}
        >
          <RealButton
            variant="danger"
            icon="trash-outline"
            title="Remove"
            onPress={() => remove(askRemove)}
          />
        </AskSheet>
      )}
    </SafeAreaView>
  );
}
