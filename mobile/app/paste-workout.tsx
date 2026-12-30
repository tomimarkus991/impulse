import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  View,
} from "react-native";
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
import { Icon } from "../src/components/ui/Icon";
import { StepButton } from "../src/components/ui/StepButton";
import {
  DEFAULT_FOR_ALL,
  matchExercise,
  parsePastedWorkout,
  planLabel,
  planRow,
  type ForAll,
  type PastedRow,
} from "../src/workout/pasteWorkout";

const ACCENT = "#0A84FF";
const WARN = "#FF9F0A";
const NEW = "new";
const EXTRA = "extra";
const MUTED = "#8e8e93";

/** What an exercise added by hand from "+ Add exercise" starts as: nothing pasted */
const NOTHING_PASTED: Omit<PastedRow, "line" | "name"> = {
  sets: null,
  unit: null,
  min: null,
  max: null,
  perSide: false,
};

const REST_CHOICES = [30, 60, 90, 120, 180] as const;
const restText = (sec: number) => (sec < 120 ? `${sec} s` : `${sec / 60} min`);

/** Stepping from "as pasted" starts here, so − gives 2 and + gives 4 */
const FROM = { sets: 3, reps: 10, seconds: 30 } as const;
const LIMITS = { sets: [1, 10], reps: [1, 50], seconds: [5, 600] } as const;
/** How much one − / + moves each: seconds in fives */
const BY = { sets: 1, reps: 1, seconds: 5 } as const;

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
  // A pasted line to pick for, or EXTRA for "+ Add exercise"
  const [picking, setPicking] = useState<number | typeof EXTRA | null>(null);
  // Exercises added by hand, below the pasted ones
  const [extra, setExtra] = useState<string[]>([]);
  const [forAll, setForAll] = useState<ForAll>(DEFAULT_FOR_ALL);
  // Open at first, so what it does is in view; Done folds it to one line
  const [forAllOpen, setForAllOpen] = useState(true);
  const scrollRef = useRef<ScrollViewInstance>(null);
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
  const extras = extra.flatMap(id => byId.get(id) ?? []);
  // What each row goes in with: shown on the row, and what the routine gets
  const planned = [
    ...rows.flatMap(r =>
      r.exercise ? [{ exercise: r.exercise, plan: planRow(r.exercise, r, forAll) }] : []
    ),
    ...extras.map(e => ({ exercise: e, plan: planRow(e, NOTHING_PASTED, forAll) })),
  ];
  const ready = rows.filter(r => r.exercise);
  const left = rows.length - ready.length;
  const hasReps = planned.some(p => p.exercise.kind === "reps");
  const hasTimed = planned.some(p => p.exercise.kind === "time");
  const step = (key: keyof typeof FROM, dir: number) =>
    setForAll(f => {
      const [lo, hi] = LIMITS[key];
      return { ...f, [key]: Math.max(lo, Math.min(hi, (f[key] ?? FROM[key]) + dir * BY[key])) };
    });
  const overridden = forAll.sets != null || forAll.reps != null || forAll.seconds != null;
  /** Whether Set for all changes this exercise's row, so its label turns blue */
  const changed = (kind: string) =>
    (kind === "reps" || kind === "time") &&
    (forAll.sets != null ||
      (kind === "reps" && forAll.reps != null) ||
      (kind === "time" && forAll.seconds != null));
  const routines = presets.filter(p => !p.archived && !isRestPreset(p));

  const pickedIds = (line: number | typeof EXTRA) => {
    if (line === EXTRA) return extra;
    const r = rows.find(x => x.line === line);
    return r?.exercise ? [r.exercise.id] : [];
  };
  const pick = (id: string | null) => {
    if (picking === EXTRA) {
      if (id) setExtra(x => [...x, id]);
    } else if (picking != null) {
      setChosen(c => ({ ...c, [picking]: id }));
      setPicking(null);
    }
  };

  const add = async () => {
    if (!planned.length || adding) return;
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
      planned.map(({ exercise, plan }) => ({
        exerciseId: exercise.id,
        sets: plan.sets,
        targetMin: plan.targetMin,
        targetMax: plan.targetMax,
        restSec: plan.restSec,
      }))
    );
    setPresets(await loadPresets());
    router.replace(`/presets/${presetId}`);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Paste a workout" />
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          ref={scrollRef}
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

          {(rows.length > 0 || extras.length > 0) && (
            <View className="gap-2">
              {rows.length > 0 && (
                <P
                  className="text-xs tracking-wider uppercase text-[#8e8e93]"
                  fontFamily="Rubik-SemiBold"
                >
                  {ready.length} of {rows.length} matched
                </P>
              )}
              {rows.map(r => {
                const plan = r.exercise ? planRow(r.exercise, r, forAll) : null;
                const differs =
                  r.exercise && r.exercise.name.toLowerCase() !== r.name.toLowerCase();
                return (
                  <Pressable
                    key={r.line}
                    accessibilityRole="button"
                    accessibilityHint="Pick the exercise for this line"
                    onPress={() => setPicking(r.line)}
                    className="px-4 py-3 rounded-2xl bg-[#1c1c1b] active:opacity-70"
                    style={!r.exercise ? { borderLeftWidth: 3, borderLeftColor: WARN } : undefined}
                  >
                    <View className="flex-row items-center gap-3">
                      <View className="flex-1">
                        <P className="text-[17px]" style={{ color: r.exercise ? "#ffffff" : WARN }}>
                          {r.exercise
                            ? r.exercise.name
                            : r.dropped
                              ? "Left out"
                              : "No match, tap to pick"}
                        </P>
                        {(differs || !r.exercise) && (
                          <P className="text-[13px]" style={{ color: MUTED }}>
                            “{r.name}”
                          </P>
                        )}
                      </View>
                      {plan && (
                        <P
                          className="text-[14px]"
                          style={{ color: changed(r.exercise!.kind) ? ACCENT : "#c7c7cc" }}
                        >
                          {planLabel(plan)}
                        </P>
                      )}
                    </View>
                    {plan?.unused && (
                      <P className="text-[12px] mt-1" style={{ color: WARN }}>
                        {plan.unused}
                      </P>
                    )}
                  </Pressable>
                );
              })}
              {extras.map(e => (
                <View
                  key={e.id}
                  className="flex-row items-center gap-3 pl-4 pr-2 py-3 rounded-2xl bg-[#1c1c1b]"
                >
                  <View className="flex-1">
                    <P className="text-[17px]" style={{ color: "#ffffff" }}>
                      {e.name}
                    </P>
                    <P className="text-[13px]" style={{ color: MUTED }}>
                      Added by you
                    </P>
                  </View>
                  <P
                    className="text-[14px]"
                    style={{ color: changed(e.kind) ? ACCENT : "#c7c7cc" }}
                  >
                    {planLabel(planRow(e, NOTHING_PASTED, forAll))}
                  </P>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${e.name}`}
                    hitSlop={8}
                    onPress={() => setExtra(x => x.filter(id => id !== e.id))}
                    className="p-2 active:opacity-60"
                  >
                    <Icon name="close" size={18} color={MUTED} />
                  </Pressable>
                </View>
              ))}
              {left > 0 && (
                <P className="text-[13px]" style={{ color: MUTED }}>
                  {left === 1 ? "1 line" : `${left} lines`} without an exercise won&apos;t be added.
                </P>
              )}
            </View>
          )}

          {text.trim().length > 0 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setPicking(EXTRA)}
              className="flex-row items-center justify-center gap-2 py-3 rounded-2xl active:opacity-70"
              style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: ACCENT }}
            >
              <Icon name="add" size={18} color={ACCENT} />
              <P className="text-[16px]" fontFamily="Rubik-SemiBold" style={{ color: ACCENT }}>
                Add exercise
              </P>
            </Pressable>
          )}

          {planned.length > 0 && (
            <View className="gap-2">
              <View className="flex-row items-center justify-between">
                <P
                  className="text-xs tracking-wider uppercase text-[#8e8e93]"
                  fontFamily="Rubik-SemiBold"
                >
                  Set for all
                </P>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => setForAllOpen(o => !o)}
                >
                  <P className="text-[14px]" fontFamily="Rubik-SemiBold" style={{ color: ACCENT }}>
                    {forAllOpen ? "Done" : "Change"}
                  </P>
                </Pressable>
              </View>
              {forAllOpen ? (
                <View
                  className="gap-3 p-4 rounded-2xl bg-[#1c1c1b]"
                  style={{ borderLeftWidth: 3, borderLeftColor: ACCENT }}
                >
                  <ForAllStepper label="Sets" value={forAll.sets} onStep={by => step("sets", by)} />
                  {hasReps && (
                    <ForAllStepper
                      label="Reps"
                      value={forAll.reps}
                      onStep={by => step("reps", by)}
                    />
                  )}
                  {hasTimed && (
                    <ForAllStepper
                      label="Seconds"
                      value={forAll.seconds}
                      unit="s"
                      onStep={by => step("seconds", by)}
                    />
                  )}
                  <View className="gap-2">
                    <P className="text-[15px]" style={{ color: "#e5e5ea" }}>
                      Rest
                    </P>
                    <View className="flex-row flex-wrap gap-2">
                      {REST_CHOICES.map(sec => {
                        const on = forAll.restSec === sec;
                        return (
                          <Pressable
                            key={sec}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: on }}
                            onPress={() => setForAll(f => ({ ...f, restSec: sec }))}
                            className="px-3 py-1.5 rounded-lg active:opacity-70"
                            style={{ backgroundColor: on ? ACCENT : "#2c2c2e" }}
                          >
                            <P className="text-[14px]" style={{ color: "#ffffff" }}>
                              {restText(sec)}
                            </P>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                  <View className="flex-row items-center justify-between gap-3">
                    <P className="flex-1 text-[12px]" style={{ color: MUTED }}>
                      Each row can still be edited in the routine.
                    </P>
                    {overridden && (
                      <Pressable
                        accessibilityRole="button"
                        hitSlop={8}
                        onPress={() =>
                          setForAll(f => ({ ...f, sets: null, reps: null, seconds: null }))
                        }
                      >
                        <P className="text-[13px]" style={{ color: ACCENT }}>
                          Use pasted
                        </P>
                      </Pressable>
                    )}
                  </View>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setForAllOpen(true)}
                  className="px-4 py-3 rounded-2xl bg-[#1c1c1b] active:opacity-70"
                >
                  <P className="text-[15px]" style={{ color: "#e5e5ea", lineHeight: 21 }}>
                    {/* Only what was set for all and touches a row here; else "As pasted" */}
                    {[
                      [
                        forAll.sets != null && `${forAll.sets} sets`,
                        hasReps && forAll.reps != null && `${forAll.reps} reps`,
                        hasTimed && forAll.seconds != null && `${forAll.seconds} s holds`,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "As pasted",
                      forAll.restSec == null ? "no rest" : `rest ${restText(forAll.restSec)}`,
                    ].join(" · ")}
                  </P>
                </Pressable>
              )}
            </View>
          )}

          {planned.length > 0 && (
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
                  // It sits at the bottom: once the keyboard is up, bring it into view
                  onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd(), 250)}
                  accessibilityLabel="Routine name"
                />
              )}
            </View>
          )}
        </ScrollView>
        <View className="px-5 pt-2 pb-4">
          <RealButton
            title={
              planned.length
                ? `Add ${planned.length} ${planned.length === 1 ? "exercise" : "exercises"}`
                : "Add exercises"
            }
            icon="add"
            onPress={add}
            disabled={!planned.length || adding}
          />
        </View>
      </KeyboardAvoidingView>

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
                pick(created.id);
                setCreatingName(null);
                setPicking(null);
              }}
            />
          ) : (
            <ExercisePicker
              exercises={exercises}
              backRef={pickerBack}
              addedIds={pickedIds(picking)}
              onToggle={(e, on) =>
                picking === EXTRA
                  ? setExtra(x => (on ? [...x, e.id] : x.filter(id => id !== e.id)))
                  : pick(on ? e.id : null)
              }
              onCreate={setCreatingName}
            />
          ))}
      </Sheet>
    </SafeAreaView>
  );
}

/** A Set for all row: − value +, where no value yet reads "As pasted" */
const ForAllStepper = ({
  label,
  value,
  unit = "",
  onStep,
}: {
  label: string;
  value: number | null;
  /** After the value: "s" for seconds */
  unit?: string;
  onStep: (dir: number) => void;
}) => (
  <View className="flex-row items-center justify-between">
    <P className="text-[15px]" style={{ color: "#e5e5ea" }}>
      {label}
    </P>
    <View className="flex-row items-center gap-3">
      <StepButton
        icon="remove"
        label={`Fewer ${label.toLowerCase()}`}
        onStep={() => onStep(-1)}
        size={36}
      />
      <P
        className="text-center"
        fontFamily={value == null ? "Rubik-Medium" : "Rubik-Bold"}
        style={{
          minWidth: 72,
          fontSize: value == null ? 13 : 18,
          color: value == null ? MUTED : "#ffffff",
        }}
      >
        {value == null ? "As pasted" : `${value}${unit && ` ${unit}`}`}
      </P>
      <StepButton
        icon="add"
        label={`More ${label.toLowerCase()}`}
        onStep={() => onStep(1)}
        size={36}
      />
    </View>
  </View>
);
