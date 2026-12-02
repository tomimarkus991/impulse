import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ExerciseForm } from "../../src/components/exercises/ExerciseForm";
import { ExercisePicker } from "../../src/components/exercises/ExercisePicker";
import { P } from "../../src/components/P";
import { TemplateItemCard } from "../../src/components/templates/TemplateItemCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { Sheet } from "../../src/components/ui/Sheet";
import { StartWorkoutSheet } from "../../src/components/workout/StartWorkoutSheet";
import { ensureNoActiveWorkout } from "../../src/components/workout/useStartWorkout";
import { createExercise, loadExercises } from "../../src/db/exercises";
import {
  addTemplateItem,
  loadTemplate,
  removeTemplateItem,
  saveTemplateLayout,
  updateTemplateItem,
} from "../../src/db/templates";
import type { SelectExercise, SelectTemplateItem } from "../../src/db/types";
import { startWorkoutNow } from "../../src/db/workoutSession";
import { useEvent } from "../../src/hooks/EventContext";
import { SECTION_LABEL, SECTIONS } from "../../src/workout/labels";
import {
  group,
  moveItem,
  nextGroupLetter,
  nextPosition,
  sortLayout,
  ungroup,
} from "../../src/workout/templateLayout";

export default function TemplateEditorScreen() {
  const presetId = Number(useLocalSearchParams<{ id: string }>().id);
  const { presets, reloadEvents, reloadWorkoutStatus } = useEvent();
  const preset = presets.find((p) => p.id === presetId);

  const [items, setItems] = useState<SelectTemplateItem[]>([]);
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  // A freshly added card opens so its targets can be filled in right away
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const reload = useCallback(async () => {
    const [t, e] = await Promise.all([loadTemplate(presetId), loadExercises()]);
    setItems(t);
    setExercises(e);
  }, [presetId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const byId = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises],
  );
  const sorted = sortLayout(items);

  const add = async (exercise: SelectExercise) => {
    const row = await addTemplateItem({
      presetId,
      exerciseId: exercise.id,
      section: "main",
      position: nextPosition(items, "main"),
      supersetGroup: null,
      sets: 3,
      targetMin: null,
      targetMax: null,
      restSec: null,
      note: null,
    });
    setJustAdded(row.id);
    setPicking(false);
    reload();
  };

  const applyLayout = (changes: ReturnType<typeof moveItem>) => {
    if (!changes.length) return;
    saveTemplateLayout(changes);
    setSelected([]);
    reload();
  };

  // A section change puts the item at the end of its new section
  const change = async (
    item: SelectTemplateItem,
    changes: Parameters<typeof updateTemplateItem>[1],
  ) => {
    const moved = changes.section && changes.section !== item.section;
    await updateTemplateItem(
      item.id,
      moved
        ? { ...changes, position: nextPosition(items, changes.section!) }
        : changes,
    );
    reload();
  };

  const selectedGroups = [
    ...new Set(
      items
        .filter((i) => selected.includes(i.id))
        .map((i) => i.supersetGroup)
        .filter(Boolean),
    ),
  ] as string[];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader
        title={preset?.title ?? "Template"}
        right={
          items.length > 0 && preset ? (
            <Pressable
              onPress={async () =>
                (await ensureNoActiveWorkout(reloadWorkoutStatus)) &&
                setStarting(true)
              }
              className="px-3.5 h-11 justify-center rounded-full bg-primary"
            >
              <P className="text-base text-white" fontFamily="Rubik-SemiBold">
                Start now
              </P>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView
        contentContainerClassName="gap-3 px-5 pt-4 pb-44"
        keyboardShouldPersistTaps="handled"
      >
        {sorted.length === 0 && (
          <P className="text-center text-[#a1a1a6]">
            No exercises yet. Without exercises this preset stays a plain
            calendar event.
          </P>
        )}
        {SECTIONS.map((section) => {
          const inSection = sorted.filter((i) => i.section === section);
          if (!inSection.length) return null;
          return (
            <View key={section} className="gap-2">
              <P className="pt-3 text-[13px] uppercase tracking-wider text-[#a1a1a6]">
                {SECTION_LABEL[section]}
              </P>
              {inSection.map((item, i) => (
                <TemplateItemCard
                  key={item.id}
                  item={item}
                  exercise={byId.get(item.exerciseId)}
                  selected={selected.includes(item.id)}
                  initiallyOpen={item.id === justAdded}
                  onToggleSelect={() =>
                    setSelected((s) =>
                      s.includes(item.id)
                        ? s.filter((x) => x !== item.id)
                        : [...s, item.id],
                    )
                  }
                  onChange={(c) => change(item, c)}
                  onMove={(d) => applyLayout(moveItem(items, item.id, d))}
                  onRemove={async () => {
                    await removeTemplateItem(item.id);
                    setSelected((s) => s.filter((x) => x !== item.id));
                    reload();
                  }}
                  canMoveUp={i > 0}
                  canMoveDown={i < inSection.length - 1}
                />
              ))}
            </View>
          );
        })}
      </ScrollView>

      <View className="absolute bottom-0 left-0 right-0 gap-2 px-5 pt-3 pb-8 bg-background">
        {selected.length > 0 && (
          <View className="flex-row items-center gap-2">
            <Ionicons name="link" size={15} color="#0A84FF" />
            <P className="flex-1 text-[13px] text-[#a1a1a6]">
              {selected.length === 1 && !selectedGroups.length
                ? "Select 2+ exercises to make a superset"
                : `${selected.length} selected for superset`}
            </P>
            <Pressable onPress={() => setSelected([])} hitSlop={8}>
              <P className="text-[13px] text-primary" fontFamily="Rubik-Medium">
                Clear
              </P>
            </Pressable>
          </View>
        )}
        <View className="flex-row gap-2.5">
          {selected.length >= 2 ? (
            <Pressable
              onPress={() => applyLayout(group(items, selected))}
              className="flex-row items-center justify-center flex-1 gap-2 h-[52px] rounded-[14px] bg-[#2c2c2b]"
            >
              <Ionicons name="link" size={18} color="#fff" />
              <P className="text-base" fontFamily="Rubik-Medium">
                Make superset {nextGroupLetter(items)}
              </P>
            </Pressable>
          ) : selectedGroups.length > 0 ? (
            <Pressable
              onPress={() =>
                applyLayout(selectedGroups.flatMap((g) => ungroup(items, g)))
              }
              className="flex-row items-center justify-center flex-1 gap-2 h-[52px] rounded-[14px] bg-[#2c2c2b]"
            >
              <Ionicons name="unlink" size={18} color="#fff" />
              <P className="text-base" fontFamily="Rubik-Medium">
                Split superset {selectedGroups.join(", ")}
              </P>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => setPicking(true)}
            className="flex-row items-center justify-center flex-1 gap-2 h-[52px] rounded-[14px] bg-primary"
          >
            <Ionicons name="add" size={20} color="#fff" />
            <P className="text-base text-white" fontFamily="Rubik-SemiBold">
              Exercise
            </P>
          </Pressable>
        </View>
      </View>

      <Sheet
        visible={picking}
        onClose={() => {
          setPicking(false);
          setCreatingName(null);
        }}
        tall
      >
        {creatingName !== null ? (
          <ExerciseForm
            initialName={creatingName}
            onCancel={() => setCreatingName(null)}
            onSave={async (input) => {
              const created = await createExercise(input);
              setCreatingName(null);
              await add(created);
            }}
          />
        ) : (
          <View className="h-[600px]">
            <ExercisePicker
              exercises={exercises}
              onPick={add}
              onCreate={setCreatingName}
            />
          </View>
        )}
      </Sheet>

      {preset && (
        <StartWorkoutSheet
          presetId={preset.id}
          title={preset.title}
          visible={starting}
          onClose={() => setStarting(false)}
          onStart={async (values) => {
            const { workoutId } = await startWorkoutNow(preset, values);
            setStarting(false);
            reloadEvents();
            reloadWorkoutStatus();
            router.replace(`/workout/${workoutId}`);
          }}
        />
      )}
    </SafeAreaView>
  );
}
