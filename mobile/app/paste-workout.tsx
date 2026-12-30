import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "../src/config";
import { P } from "../src/components/P";
import { ExerciseForm } from "../src/components/exercises/ExerciseForm";
import { ExercisePicker } from "../src/components/exercises/ExercisePicker";
import { Field } from "../src/components/ui/Field";
import { RealButton } from "../src/components/ui/RealButton";
import { ScreenHeader } from "../src/components/ui/ScreenHeader";
import { Sheet } from "../src/components/ui/Sheet";
import { createExercise, loadExercises } from "../src/db/exercises";
import { addPastedWorkout } from "../src/db/pasteWorkout";
import { createPreset, loadPresets } from "../src/db/presets";
import type { SelectExercise, SelectPreset } from "../src/db/types";
import { useEvent } from "../src/hooks/EventContext";
import { isRestPreset } from "../src/utils/presets";
import { amountLabel, matchExercise, parsePastedWorkout } from "../src/workout/pasteWorkout";

const ACCENT = "#0A84FF";
const WARN = "#FF9F0A";
const NEW = "new";

const PLACEHOLDER =
  "1. Glute bridge 10 reps\n2. Side plank 30 seconds each side\n3. Push-ups 3x8-12";

/**
 * Paste a workout: a list copied from a post, read line by line. Each line shows the exercise
 * it matched and its amount; tapping one picks another, and a line with no match is left out
 * unless the user picks one. The rows go to the end of a routine's Main, or a new routine.
 */
export default function PasteWorkoutScreen() {
  const { setPresets } = useEvent();
  const [text, setText] = useState("");
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [presets, setLocalPresets] = useState<SelectPreset[]>([]);
  // Picks the user made by hand, by line; null drops the line
  const [chosen, setChosen] = useState<Record<number, string | null>>({});
  const [picking, setPicking] = useState<number | null>(null);
  // The new exercise form, opened from the picker's search, with the name typed
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const formBack = useRef<(() => boolean) | null>(null);
  const pickerBack = useRef<(() => boolean) | null>(null);
  const [target, setTarget] = useState<number | typeof NEW>(NEW);
  const [title, setTitle] = useState("Pasted workout");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    loadExercises().then(setExercises);
    loadPresets().then(setLocalPresets);
  }, []);

  const byId = useMemo(() => new Map(exercises.map(e => [e.id, e])), [exercises]);
  const rows = useMemo(
    () =>
      parsePastedWorkout(text).map(r => {
        const id = r.line in chosen ? chosen[r.line] : matchExercise(r.name, exercises)?.id;
        return {
          ...r,
          exercise: id ? (byId.get(id) ?? null) : null,
          dropped: chosen[r.line] === null,
        };
      }),
    [text, chosen, exercises, byId]
  );
  const ready = rows.filter(r => r.exercise);
  const left = rows.length - ready.length;
  const routines = presets.filter(p => !p.archived && !isRestPreset(p));

  const pickedIds = (line: number) => {
    const r = rows.find(x => x.line === line);
    return r?.exercise ? [r.exercise.id] : [];
  };

  const add = async () => {
    if (!ready.length || adding) return;
    setAdding(true);
    const presetId =
      target === NEW
        ? (
            await createPreset(presets, {
              title: title.trim() || "Pasted workout",
              color: colors.events.kollane,
            })
          ).id
        : target;
    await addPastedWorkout(
      presetId,
      ready.map(r => ({
        exerciseId: r.exercise!.id,
        sets: r.sets,
        unit: r.unit,
        min: r.min,
        max: r.max,
      }))
    );
    setPresets(await loadPresets());
    router.replace(`/presets/${presetId}`);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Paste a workout" />
      <ScrollView
        contentContainerClassName="px-5 pt-2 pb-6 gap-5"
        keyboardShouldPersistTaps="handled"
      >
        <View className="gap-2">
          <P className="text-[15px] text-[#a1a1a6]">
            Paste a list from a post or a note, one exercise per line.
          </P>
          <Field
            value={text}
            onChangeText={setText}
            onClear={() => setText("")}
            placeholder={PLACEHOLDER}
            multiline
            autoFocus
            textAlignVertical="top"
            style={{ minHeight: 140 }}
            accessibilityLabel="Pasted workout"
          />
        </View>

        {rows.length > 0 && (
          <View className="gap-2">
            <P
              className="text-xs tracking-wider uppercase text-[#8e8e93]"
              fontFamily="Rubik-SemiBold"
            >
              {ready.length} of {rows.length} matched
            </P>
            {rows.map(r => {
              const amount = amountLabel(r);
              const differs = r.exercise && r.exercise.name.toLowerCase() !== r.name.toLowerCase();
              return (
                <Pressable
                  key={r.line}
                  accessibilityRole="button"
                  accessibilityHint="Pick the exercise for this line"
                  onPress={() => setPicking(r.line)}
                  className="flex-row items-center gap-3 px-4 py-3 rounded-2xl bg-[#1c1c1b] active:opacity-70"
                  style={!r.exercise ? { borderLeftWidth: 3, borderLeftColor: WARN } : undefined}
                >
                  <View className="flex-1">
                    <P className="text-[17px]" style={{ color: r.exercise ? "#ffffff" : WARN }}>
                      {r.exercise
                        ? r.exercise.name
                        : r.dropped
                          ? "Left out"
                          : "No match, tap to pick"}
                    </P>
                    {(differs || !r.exercise) && (
                      <P className="text-[13px]" style={{ color: "#8e8e93" }}>
                        “{r.name}”
                      </P>
                    )}
                  </View>
                  {amount && (
                    <P className="text-[14px]" style={{ color: "#c7c7cc" }}>
                      {amount}
                    </P>
                  )}
                </Pressable>
              );
            })}
            {left > 0 && (
              <P className="text-[13px]" style={{ color: "#8e8e93" }}>
                {left === 1 ? "1 line" : `${left} lines`} without an exercise won&apos;t be added.
              </P>
            )}
          </View>
        )}

        {ready.length > 0 && (
          <View className="gap-2">
            <P
              className="text-xs tracking-wider uppercase text-[#8e8e93]"
              fontFamily="Rubik-SemiBold"
            >
              Add to
            </P>
            <View className="flex-row flex-wrap gap-2">
              {[{ id: NEW, title: "New routine" } as const, ...routines].map(p => {
                const on = target === p.id;
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => setTarget(p.id)}
                    className="px-4 py-2 rounded-xl active:opacity-70"
                    style={{ backgroundColor: on ? ACCENT : "#2c2c2e" }}
                  >
                    <P className="text-[15px]" style={{ color: "#ffffff" }}>
                      {p.title}
                    </P>
                  </Pressable>
                );
              })}
            </View>
            {target === NEW && (
              <Field
                value={title}
                onChangeText={setTitle}
                placeholder="Routine name"
                accessibilityLabel="Routine name"
              />
            )}
          </View>
        )}
      </ScrollView>
      <View className="px-5 pt-2 pb-4">
        <RealButton
          title={
            ready.length
              ? `Add ${ready.length} ${ready.length === 1 ? "exercise" : "exercises"}`
              : "Add exercises"
          }
          icon="add"
          onPress={add}
          disabled={!ready.length || adding}
        />
      </View>

      <Sheet
        visible={picking != null}
        onClose={() => {
          setPicking(null);
          setCreatingName(null);
        }}
        stepBack={() =>
          creatingName !== null
            ? (formBack.current?.() ?? false) || (setCreatingName(null), true)
            : (pickerBack.current?.() ?? false)
        }
        tall
        fill
      >
        {picking != null &&
          (creatingName !== null ? (
            <ExerciseForm
              initialName={creatingName}
              backRef={formBack}
              onCancel={() => setCreatingName(null)}
              onSave={async (input, image) => {
                const created = await createExercise(input, image);
                setExercises(await loadExercises());
                setChosen(c => ({ ...c, [picking]: created.id }));
                setCreatingName(null);
                setPicking(null);
              }}
            />
          ) : (
            <ExercisePicker
              exercises={exercises}
              backRef={pickerBack}
              addedIds={pickedIds(picking)}
              onToggle={(e, on) => {
                setChosen(c => ({ ...c, [picking]: on ? e.id : null }));
                setPicking(null);
              }}
              onCreate={setCreatingName}
            />
          ))}
      </Sheet>
    </SafeAreaView>
  );
}
