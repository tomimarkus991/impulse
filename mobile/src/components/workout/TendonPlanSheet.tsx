import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { editPlan, exercisePlanRegions, startPlan, stopPlan } from "../../db/loadPlans";
import { loadLatestWeighIn } from "../../db/measurements";
import { isTendonHeavy } from "../../db/seed/library";
import type { SelectExercise } from "../../db/types";
import { ymd } from "../../workout/guardrails/history";
import {
  kgText,
  MAX_WEEKS,
  MIN_STEP_KG,
  isLightTendonLift,
  nudgePlan,
  planDefaults,
  planRuleLine,
  type LoadPlan,
  type PlanForm,
} from "../../workout/loadPlan";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";

/** One labelled −/+ row: the label left, − value + right */
const StepRow = ({
  label,
  value,
  onStep,
  canDown,
  canUp = true,
}: {
  label: string;
  value: string;
  onStep: (dir: 1 | -1) => void;
  canDown: boolean;
  canUp?: boolean;
}) => (
  <View className="flex-row items-center justify-between bg-[#2c2c2b] rounded-xl pl-3.5 pr-2 py-2 gap-3">
    <P className="text-[16px] text-[#a1a1a6] flex-shrink">{label}</P>
    <View className="flex-row items-center gap-2">
      <StepButton
        icon="remove"
        label={`${label} down`}
        disabled={!canDown}
        onStep={() => onStep(-1)}
      />
      <P
        className="text-[17px] text-white text-center min-w-[84px]"
        fontFamily="Rubik-SemiBold"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {value}
      </P>
      <StepButton icon="add" label={`${label} up`} disabled={!canUp} onStep={() => onStep(1)} />
    </View>
  </View>
);

/**
 * Sets up a tendon plan (from the offer on the workout card) or changes one: current load,
 * target, step and weeks per step, the rule a step follows and roughly when the target is reached.
 * A changed load restarts the plan's clock (editPlan).
 */
export const TendonPlanSheet = ({
  exercise,
  plan,
  startLoadKg,
  defaultStepKg,
  onClose,
  onSaved,
}: {
  exercise: SelectExercise;
  /** The plan to change; absent to set one up */
  plan?: LoadPlan;
  /** A new plan's load: the heaviest work-set kg of the exercise's last workout */
  startLoadKg: number;
  /** A new plan's step: the exercise's load step, else 1 kg */
  defaultStepKg: number;
  onClose: () => void;
  onSaved: () => void;
}) => {
  const [form, setForm] = useState<PlanForm>(() =>
    plan
      ? {
          loadKg: plan.loadKg,
          targetKg: plan.targetKg,
          stepKg: plan.stepKg,
          weeksPerStep: plan.weeksPerStep,
        }
      : planDefaults(startLoadKg, defaultStepKg, {
          tendon: isTendonHeavy(exercise.id),
          light: isLightTendonLift(exercise),
          // Weight added on bodyweight: the step goes by all that's lifted
          bodyweightKg:
            exercise.loadStyle === "bodyweight" ? (loadLatestWeighIn()?.kg ?? null) : null,
        })
  );
  const [busy, setBusy] = useState(false);
  const regions = useMemo(() => exercisePlanRegions(exercise), [exercise]);
  const step = (field: keyof PlanForm) => (dir: 1 | -1) => setForm(f => nudgePlan(f, field, dir));

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      onSaved();
    } catch (e) {
      console.warn("Failed to save the tendon plan", e);
      setBusy(false);
    }
  };
  const save = () =>
    run(() => (plan ? editPlan(plan.id, form) : startPlan({ exerciseId: exercise.id, ...form })));

  return (
    <Sheet visible onClose={onClose} locked={busy}>
      <View className="gap-3">
        <View className="gap-0.5">
          <P className="text-xl" fontFamily="Rubik-SemiBold">
            Tendon plan
          </P>
          <P className="text-[15px] text-[#a1a1a6]">{exercise.name}</P>
        </View>
        <StepRow
          label="Current load"
          value={`${kgText(form.loadKg)} kg`}
          onStep={step("loadKg")}
          canDown={form.loadKg > 0}
        />
        <StepRow
          label="Target"
          value={`${kgText(form.targetKg)} kg`}
          onStep={step("targetKg")}
          canDown={form.targetKg > form.loadKg + form.stepKg}
        />
        <StepRow
          label="Step"
          value={`${kgText(form.stepKg)} kg`}
          onStep={step("stepKg")}
          canDown={form.stepKg > MIN_STEP_KG}
        />
        <StepRow
          label="Weeks per step"
          value={`${form.weeksPerStep} wk`}
          onStep={step("weeksPerStep")}
          canDown={form.weeksPerStep > 1}
          canUp={form.weeksPerStep < MAX_WEEKS}
        />
        <P className="text-[14px] text-[#a1a1a6]">{planRuleLine(form, regions, ymd(new Date()))}</P>
        <RealButton title={plan ? "Save" : "Start plan"} disabled={busy} onPress={save} />
        {plan && (
          <RealButton
            variant="danger"
            title="Stop plan"
            disabled={busy}
            onPress={() => run(() => stopPlan(plan.id))}
          />
        )}
      </View>
    </Sheet>
  );
};
