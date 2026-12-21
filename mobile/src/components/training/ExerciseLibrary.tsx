import React, { MutableRefObject, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { createExercise, ExerciseInput, removeExercise, updateExercise } from "../../db/exercises";
import { isPersonal } from "../../db/seed/library";
import type { SelectExercise } from "../../db/types";
import { ExerciseForm } from "../exercises/ExerciseForm";
import { ExercisePicker } from "../exercises/ExercisePicker";
import { AskSheet } from "../ui/AskSheet";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

/** The screen's bg-background, so the picker's panels blend into it */
const SCREEN_COLOR = "#151514";

/**
 * The Training tab's Exercises part: the library to browse, and the sheet that creates or edits an
 * exercise. The screen's New button opens the create form through `newRef`.
 */
export const ExerciseLibrary = ({
  exercises,
  reload,
  newRef,
}: {
  exercises: SelectExercise[];
  reload: () => Promise<void> | void;
  newRef: MutableRefObject<(() => void) | null>;
}) => {
  const [editing, setEditing] = useState<SelectExercise | { newName: string } | null>(null);
  const [askRemove, setAskRemove] = useState<SelectExercise | null>(null);
  const isNew = editing !== null && "newName" in editing;

  useEffect(() => {
    newRef.current = () => setEditing({ newName: "" });
    return () => {
      newRef.current = null;
    };
  }, [newRef]);

  const formBack = useRef<(() => boolean) | null>(null);

  const save = async (input: ExerciseInput, image: string | null) => {
    if (!editing) return;
    // Narrow in the condition itself; a separate boolean doesn't narrow `editing`
    if ("newName" in editing) await createExercise(input, image);
    else await updateExercise(editing.id, { ...input, archived: false });
    setEditing(null);
    reload();
  };

  const remove = async (exercise: SelectExercise) => {
    setAskRemove(null);
    await removeExercise(exercise.id);
    setEditing(null);
    reload();
  };

  return (
    <View className="flex-1">
      <ExercisePicker
        exercises={exercises}
        background={SCREEN_COLOR}
        // Tapping a card shows its details. Users edit their own exercises; the library's owner
        // edits the library from a development build
        onEdit={setEditing}
        canEdit={e => __DEV__ || isPersonal(e.id)}
        onCreate={name => setEditing({ newName: name })}
      />
      <Sheet
        visible={editing !== null}
        onClose={() => setEditing(null)}
        tall
        // The form scrolls itself and pins its buttons
        fill
        stepBack={() => formBack.current?.() ?? false}
      >
        {editing !== null && (
          <ExerciseForm
            initial={isNew ? undefined : (editing as SelectExercise)}
            initialName={isNew ? (editing as { newName: string }).newName : ""}
            onSave={save}
            onCancel={() => setEditing(null)}
            onRemove={isNew ? undefined : () => setAskRemove(editing as SelectExercise)}
            onPhotoChanged={reload}
            backRef={formBack}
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
            icon="trash"
            title="Remove"
            onPress={() => remove(askRemove)}
          />
        </AskSheet>
      )}
    </View>
  );
};
