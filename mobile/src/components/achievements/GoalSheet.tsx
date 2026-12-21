import React, { useMemo, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import Animated, { Easing, FadeIn } from "react-native-reanimated";
import {
  bestFor,
  goalMet,
  goalMetricsFor,
  goalFromInput,
  goalStart,
  goalTarget,
  goalLevel,
} from "../../achievements/goals";
import type { GoalMetric, GoalSpec } from "../../achievements/types";
import { createExercise } from "../../db/exercises";
import { createGoal } from "../../db/goals";
import { libraryLoadStep } from "../../db/seed/library";
import type { SelectExercise } from "../../db/types";
import { loadStepFor, timeStepFor } from "../../workout/loadCard";
import type { BandInfo, ProgressSet } from "../../workout/progress/types";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { ExerciseForm } from "../exercises/ExerciseForm";
import { ExercisePicker } from "../exercises/ExercisePicker";
import { P } from "../P";
import { FieldRow } from "../progress/LogResultSheet";
import { toNumber } from "../ui/Field";
import { RealButton } from "../ui/RealButton";
import { useStepNudge } from "../ui/RollingNumber";
import { Sheet } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";

const enter = FadeIn.duration(180).easing(Easing.out(Easing.cubic));
const BLUE = "#0A84FF";

const tileLabel = (m: GoalMetric, external: boolean) =>
  ({ load: external ? "Weight" : "Added kg", reps: "Reps", hold: "Hold", no_band: "No band" })[m];

/** The stepper's unit: kg, reps or seconds. */
const unitOf = (g: GoalSpec) =>
  g.metric === "load"
    ? "kg"
    : g.metric === "hold" || (g.metric === "no_band" && g.time)
      ? "s"
      : "reps";

/** `seconds` is the hold at hand, for a hold's step */
const stepOf = (e: SelectExercise, g: GoalSpec, seconds: number | null) => {
  const unit = unitOf(g);
  if (unit === "kg") return loadStepFor(e.loadStepKg, libraryLoadStep(e.id));
  if (unit === "s") return timeStepFor(e.timeStepSec, seconds);
  return 1;
};

const round = (n: number) => Math.round(n * 100) / 100;

/** "Best now: +20 kg · 67%" */
const bestText = (g: GoalSpec, best: number | null) => {
  if (best == null) return "Best now: none yet";
  const pct = Math.min(100, Math.round((best / goalTarget(g)) * 100));
  const unit = unitOf(g);
  const value =
    unit === "kg"
      ? `${g.external ? "" : "+"}${best} kg`
      : unit === "s"
        ? `${best} s`
        : `${best} reps`;
  return `Best now: ${value} · ${pct}%`;
};

/** A − / + pair around a number the user can also type. */
const Stepper = ({
  text,
  setText,
  step,
  min,
  label,
  big,
}: {
  text: string;
  setText: (t: string) => void;
  step: number;
  min: number;
  label: string;
  big?: boolean;
}) => {
  const { style, nudge } = useStepNudge();
  const n = toNumber(text) ?? 0;
  const go = (dir: 1 | -1) => {
    nudge(dir);
    setText(String(Math.max(min, round(n + dir * step))));
  };
  const size = big ? 56 : 40;
  return (
    <View className="flex-row items-center justify-between">
      <StepButton
        icon="remove"
        label={`${label} less`}
        size={size}
        disabled={n <= min}
        onStep={() => go(-1)}
      />
      <Animated.View style={style} className="flex-1 items-center">
        <TextInput
          accessibilityLabel={label}
          keyboardType="decimal-pad"
          selectTextOnFocus
          value={text}
          onChangeText={setText}
          onEndEditing={() => setText(String(Math.max(min, n)))}
          className="text-white text-center min-w-[120px]"
          style={[
            inputTextStyle,
            {
              fontFamily: "Rubik-ExtraBold",
              fontVariant: ["tabular-nums"],
              fontSize: big ? 56 : 28,
              lineHeight: big ? 64 : 34,
              height: big ? 64 : 34,
            },
          ]}
        />
      </Animated.View>
      <StepButton icon="add" label={`${label} more`} size={size} onStep={() => go(1)} />
    </View>
  );
};

/**
 * Spec 2.4: a new goal on one exercise. Pick the exercise, a metric that fits it and the number;
 * the sheet shows the best so far and refuses a goal that's already met.
 */
export const GoalSheet = ({
  exercises,
  sets,
  bands,
  onClose,
  onAdded,
}: {
  exercises: SelectExercise[];
  sets: ProgressSet[];
  bands: Map<string, BandInfo>;
  onClose: () => void;
  onAdded: () => void;
}) => {
  // Made in this sheet: the parent's list doesn't have them until it reloads
  const [made, setMade] = useState<SelectExercise[]>([]);
  const choices = useMemo(
    () =>
      // Once the parent reloads, it has them too
      [...exercises, ...made.filter(m => !exercises.some(e => e.id === m.id))].filter(
        e => !e.archived && goalMetricsFor(e).length > 0
      ),
    [exercises, made]
  );
  const [exercise, setExercise] = useState<SelectExercise | null>(null);
  const [picking, setPicking] = useState(true);
  const pickerBack = useRef<(() => boolean) | null>(null);
  const formBack = useRef<(() => boolean) | null>(null);
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const [metric, setMetric] = useState<GoalMetric | null>(null);
  const [text, setText] = useState("1");
  const [repsText, setRepsText] = useState("1");
  const [saving, setSaving] = useState(false);

  const own = useMemo(
    () => (exercise ? sets.filter(s => s.exerciseId === exercise.id) : []),
    [exercise, sets]
  );
  const number = toNumber(text) ?? 0;
  const reps = Math.max(1, Math.round(toNumber(repsText) ?? 1));
  const spec = exercise && metric ? goalFromInput(exercise, metric, number, reps) : null;
  const best = spec ? bestFor(spec, own, bands) : null;
  const met = !!spec && goalMet(spec, best);
  const canAdd = !!spec && goalTarget(spec) > 0 && !met && !saving;

  /** Starts a metric one step above the best so far. */
  const chooseMetric = (e: SelectExercise, m: GoalMetric) => {
    setMetric(m);
    setRepsText("1");
    const probe = goalFromInput(e, m, 1, 1);
    const b = bestFor(
      probe,
      sets.filter(s => s.exerciseId === e.id),
      bands
    );
    setText(String(goalStart(b, stepOf(e, probe, b))));
  };

  const pick = (e: SelectExercise) => {
    setExercise(e);
    setPicking(false);
    chooseMetric(e, goalMetricsFor(e)[0]);
  };

  // A second tap in the same frame still sees canAdd true
  const busy = useRef(false);
  const add = async () => {
    if (!exercise || !spec || !canAdd || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await createGoal({
        exerciseId: exercise.id,
        metric: spec.metric,
        value: spec.value,
        minReps: spec.minReps,
        tier: goalLevel(spec, best),
      });
      onAdded();
    } catch (e) {
      console.warn("Goal failed to save", e);
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      tall
      // The picker and the form each scroll themselves
      fill={picking}
      stepBack={() => {
        // Back on the form steps through its pages, then returns to the picker
        if (creatingName !== null) {
          if (!formBack.current?.()) setCreatingName(null);
          return true;
        }
        if (!picking || !exercise) return false;
        if (!pickerBack.current?.()) setPicking(false);
        return true;
      }}
    >
      {picking && creatingName !== null ? (
        <ExerciseForm
          initialName={creatingName}
          backRef={formBack}
          onCancel={() => setCreatingName(null)}
          onSave={async (input, image) => {
            const created = await createExercise(input, image);
            setCreatingName(null);
            // A kind with no goal metric (a timed hold with a load) isn't a goal choice
            if (goalMetricsFor(created).length === 0) return;
            setMade(m => [...m, created]);
            pick(created);
          }}
        />
      ) : picking ? (
        <Animated.View entering={enter} style={{ flex: 1 }}>
          <ExercisePicker
            backRef={pickerBack}
            exercises={choices}
            addedIds={exercise ? [exercise.id] : []}
            header={
              <P className="text-xl" fontFamily="Rubik-SemiBold">
                Goal for which exercise?
              </P>
            }
            onToggle={(e, adding) => (adding ? pick(e) : setPicking(false))}
            onCreate={setCreatingName}
          />
        </Animated.View>
      ) : (
        exercise &&
        spec && (
          <Animated.View entering={enter} className="gap-3">
            <P className="text-[20px]" fontFamily="Rubik-SemiBold">
              New goal
            </P>
            <FieldRow label="Exercise" value={exercise.name} onPress={() => setPicking(true)} />

            <View className="flex-row gap-2">
              {goalMetricsFor(exercise).map(m => {
                const on = m === metric;
                return (
                  <Pressable
                    key={m}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => chooseMetric(exercise, m)}
                    className="flex-1 items-center rounded-xl px-2 py-3"
                    style={{
                      backgroundColor: "#2c2c2b",
                      borderWidth: 1,
                      borderColor: on ? BLUE : "#2c2c2b",
                    }}
                  >
                    <P
                      className="text-[15px]"
                      fontFamily="Rubik-Medium"
                      style={{ color: on ? BLUE : "#E5E5E7" }}
                      numberOfLines={1}
                    >
                      {tileLabel(m, spec.external)}
                    </P>
                  </Pressable>
                );
              })}
            </View>

            <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6] mt-1">
              {spec.metric === "no_band"
                ? `${unitOf(spec) === "s" ? "Seconds" : "Reps"} without a band`
                : { kg: spec.external ? "Kg" : "Added kg", s: "Seconds", reps: "Reps" }[
                    unitOf(spec)
                  ]}
            </P>
            <Stepper
              big
              text={text}
              setText={setText}
              step={stepOf(exercise, spec, toNumber(text))}
              min={unitOf(spec) === "kg" ? 0 : 1}
              label={tileLabel(spec.metric, spec.external)}
            />

            {spec.metric === "load" && (
              <>
                <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6] mt-1">
                  Reps at that load
                </P>
                <Stepper text={repsText} setText={setRepsText} step={1} min={1} label="Reps" />
              </>
            )}

            <P className="text-[15px] text-[#a1a1a6] text-center mt-1">{bestText(spec, best)}</P>
            {met && (
              <P className="text-[15px] text-center" style={{ color: "#FFD60A" }}>
                {"You've already done this"}
              </P>
            )}
            <RealButton title="Add goal" disabled={!canAdd} onPress={add} />
          </Animated.View>
        )
      )}
    </Sheet>
  );
};
