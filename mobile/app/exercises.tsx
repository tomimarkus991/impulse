import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ExerciseForm } from "../src/components/exercises/ExerciseForm";
import { ExercisePicker } from "../src/components/exercises/ExercisePicker";
import { GroupList } from "../src/components/groups/GroupList";
import { NameSheet } from "../src/components/groups/NameSheet";
import { AskSheet } from "../src/components/ui/AskSheet";
import { RealButton } from "../src/components/ui/RealButton";
import { ScreenHeader } from "../src/components/ui/ScreenHeader";
import { Sheet } from "../src/components/ui/Sheet";
import { SlidingTabs } from "../src/components/ui/SlidingTabs";
import { createGroup, type GroupSummary, loadGroups } from "../src/db/exerciseGroups";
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

type Tab = "exercises" | "groups";
const TABS: { value: Tab; label: string }[] = [
  { value: "exercises", label: "Exercises" },
  { value: "groups", label: "Groups" },
];

export default function ExercisesScreen() {
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [editing, setEditing] = useState<SelectExercise | { newName: string } | null>(null);
  // Closes the picker's info or filter panel, so the back arrow goes back to the list first
  const pickerBack = useRef<(() => boolean) | null>(null);
  const [tab, setTab] = useState<Tab>("exercises");
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [naming, setNaming] = useState(false);

  const reload = useCallback(async () => setExercises(await loadExercises()), []);
  useEffect(() => {
    reload();
  }, [reload]);
  // On focus: a group's page may have renamed, changed or deleted it
  useFocusEffect(useCallback(() => setGroups(loadGroups()), []));
  const names = useMemo(() => new Map(exercises.map(e => [e.id, e.name])), [exercises]);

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

  const newGroup = (name: string) => {
    const id = createGroup(name);
    setNaming(false);
    router.push(`/groups/${id}`);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader
        title="Exercises"
        onBack={() => (tab === "exercises" ? (pickerBack.current?.() ?? false) : false)}
        right={
          <RealButton
            size="pill"
            icon="add"
            title="New"
            accessibilityLabel={tab === "groups" ? "New group" : "New exercise"}
            onPress={() => (tab === "groups" ? setNaming(true) : setEditing({ newName: "" }))}
          />
        }
      />
      <View className="px-5 pt-1">
        <SlidingTabs options={TABS} value={tab} onChange={setTab} />
      </View>
      <View className="flex-1 px-5 pt-3">
        {tab === "exercises" ? (
          <ExercisePicker
            exercises={exercises}
            background={SCREEN_COLOR}
            backRef={pickerBack}
            // Tapping a card shows its details. Users edit their own exercises; the library's owner
            // edits the library from a development build
            onEdit={setEditing}
            canEdit={e => __DEV__ || isPersonal(e.id)}
            onCreate={name => setEditing({ newName: name })}
          />
        ) : (
          <GroupList groups={groups} names={names} onPress={id => router.push(`/groups/${id}`)} />
        )}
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
      <Sheet visible={naming} onClose={() => setNaming(false)}>
        {naming && (
          <NameSheet
            title="New group"
            subtitle="Accessory · you can change the section on its page"
            initial=""
            button="Make group"
            onSave={newGroup}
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
    </SafeAreaView>
  );
}
