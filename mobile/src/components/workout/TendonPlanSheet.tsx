import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { editPlan, exercisePlanRegions, startPlan, stopPlan } from "../../db/loadPlans";
import { loadLatestWeighIn } from "../../db/measurements";
import { isTendonHeavy } from "../../db/seed/library";
import type { LoadStyle, SelectExercise } from "../../db/types";
import {
  setSessionExerciseSets,
  setSessionPlannedRows,
  setWarmupPlan,
} from "../../db/workoutSession";
import { ymd } from "../../workout/guardrails/history";
import {
  kgText,
  MAX_WEEKS,
  MIN_STEP_KG,
  isLightTendonLift,
  nudgePlan,
  planRuleLine,
  type LoadPlan,
  type PlanForm,
} from "../../workout/loadPlan";
import {
  estimateText,
  historySetText,
  planFromHistory,
  planHistory,
  testDrafts,
  testPlan,
  type PlanHistory,
  type TestPlan,
} from "../../workout/planFromHistory";
import type { BandInfo, ProgressSet } from "../../workout/progress/types";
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

const GREY = "#a1a1a6";

/** One label / value line in a box */
const Line = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <View className="flex-row items-baseline justify-between gap-3 py-0.5">
    <P className="text-[14px]" style={{ color: GREY }}>
      {label}
    </P>
    <View className="items-end flex-shrink">
      <P className="text-[15px] text-white" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </P>
      {sub && (
        <P className="text-[13px] text-right" style={{ color: GREY }}>
          {sub}
        </P>
      )}
    </View>
  </View>
);

/** "From your history": the best set ever, the latest workout's best and the estimated max now */
const HistoryBox = ({
  h,
  loadStyle,
  today,
}: {
  h: PlanHistory;
  loadStyle: LoadStyle;
  today: string;
}) => {
  const estimate = estimateText(h, loadStyle);
  return (
    <View className="bg-[#2c2c2b] rounded-xl px-3.5 py-2.5 gap-0.5">
      <P className="text-[13px] uppercase tracking-wide pb-0.5" style={{ color: GREY }}>
        From your history
      </P>
      {h.best && <Line label="Best ever" value={historySetText(h.best, loadStyle, today)} />}
      {h.now && <Line label="Now" value={historySetText(h.now, loadStyle, today)} />}
      {estimate && <Line label="Estimated max now" value={estimate} />}
    </View>
  );
};

/** "Test today": two warm-ups and one test set, for when no heavy set was done lately */
const TestBox = ({ test, loadStyle }: { test: TestPlan; loadStyle: LoadStyle }) => {
  const kg = (n: number) =>
    loadStyle === "external" ? `${kgText(n)} kg` : n > 0 ? `+${kgText(n)} kg` : "Bodyweight";
  return (
    <View className="bg-[#2c2c2b] rounded-xl px-3.5 py-2.5 gap-1">
      <P className="text-[16px]" fontFamily="Rubik-SemiBold">
        Test today
      </P>
      <P className="text-[14px]" style={{ color: GREY }}>
        No set of 8 reps or fewer in the last 6 weeks, so your max is a guess. One test set makes
        the plan fit.
      </P>
      {test.warmups.map((w, i) => (
        <Line key={i} label={`Warm-up ${i + 1}`} value={`${kg(w.kg)} × ${w.reps}`} />
      ))}
      <Line
        label="Test set"
        value={kg(test.test.kg)}
        sub="As many clean reps, stop 1 before failing"
      />
    </View>
  );
};

/**
 * Sets up a tendon plan (from the offer on the workout card) or changes one: current load,
 * target, step and weeks per step, the rule a step follows and roughly when the target is reached.
 * A changed load restarts the plan's clock (editPlan).
 *
 * A new plan is prefilled from `history` (workout/planFromHistory) under a "From your history" box.
 * With no heavy set lately it first offers a test set: Test now plans it on the card (`card`).
 */
export const TendonPlanSheet = ({
  exercise,
  plan,
  startLoadKg,
  defaultStepKg,
  history = [],
  bands = new Map(),
  bodyweightKg,
  targetMin = null,
  card,
  onClose,
  onSaved,
  onTested,
}: {
  exercise: SelectExercise;
  /** The plan to change; absent to set one up */
  plan?: LoadPlan;
  /** Today's working kg: a new plan never starts below it */
  startLoadKg: number;
  /** A new plan's step: the exercise's load step, else 1 kg */
  defaultStepKg: number;
  /** The exercise's work sets, oldest first, today's logged ones included */
  history?: ProgressSet[];
  bands?: Map<string, BandInfo>;
  /** Today's bodyweight (the workout's); the last weigh-in when absent */
  bodyweightKg?: number | null;
  /** The bottom of the rep range; 8 when absent */
  targetMin?: number | null;
  /** The workout card, while the workout runs: Test now plans the test on it */
  card?: { weId: string; sets: { warmup: boolean }[]; rowCount: number };
  onClose: () => void;
  onSaved: () => void;
  /** After Test now planned the test rows */
  onTested?: () => void;
}) => {
  const today = ymd(new Date());
  const loadStyle = exercise.loadStyle as LoadStyle;
  const bw = useMemo(
    () =>
      exercise.loadStyle === "bodyweight"
        ? (bodyweightKg ?? loadLatestWeighIn()?.kg ?? null)
        : null,
    [exercise.loadStyle, bodyweightKg]
  );
  const opts = {
    tendon: isTendonHeavy(exercise.id),
    light: isLightTendonLift(exercise),
    // Weight added on bodyweight: the step goes by all that's lifted
    bodyweightKg: bw,
  };
  // Read once as the sheet opens: the prefill doesn't move under the user's steppers
  const [h] = useState(() => planHistory(history, { loadStyle, bands }, today, bw));
  const [prefill] = useState(() =>
    planFromHistory(h, {
      todayKg: startLoadKg,
      stepKg: defaultStepKg,
      targetMin,
      loadStyle,
      opts,
    })
  );
  const [test] = useState(() =>
    plan || !h.thin ? null : testPlan(h, prefill.form.stepKg, startLoadKg)
  );
  const [skipTest, setSkipTest] = useState(false);
  const [form, setForm] = useState<PlanForm>(() =>
    plan
      ? {
          loadKg: plan.loadKg,
          targetKg: plan.targetKg,
          stepKg: plan.stepKg,
          weeksPerStep: plan.weeksPerStep,
        }
      : prefill.form
  );
  // The comeback's why shows while the quicker pace it explains is still picked
  const why =
    !plan && prefill.why && form.weeksPerStep === prefill.form.weeksPerStep ? prefill.why : null;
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

  /** Test now: the warm-ups into the warm-up box, the test set on the next open row */
  const testNow = () => {
    if (!card || !test || busy) return;
    setBusy(true);
    (async () => {
      const index = card.sets.filter(s => !s.warmup).length;
      const d = testDrafts(test, exercise.perSide, card.sets.length);
      if (d.warmups.length) setWarmupPlan(card.weId, d.warmups);
      if (index >= card.rowCount) await setSessionExerciseSets(card.weId, index + 1);
      setSessionPlannedRows(card.weId, [{ index, draft: d.test }]);
      (onTested ?? onSaved)();
    })().catch(e => {
      console.warn("Failed to plan the test set", e);
      setBusy(false);
    });
  };
  const showHistory = !plan && h.best != null;

  if (test && !skipTest)
    return (
      <Sheet visible onClose={onClose} locked={busy}>
        <View className="gap-3">
          <View className="gap-0.5">
            <P className="text-xl" fontFamily="Rubik-SemiBold">
              Tendon plan
            </P>
            <P className="text-[15px] text-[#a1a1a6]">{exercise.name}</P>
          </View>
          {showHistory && <HistoryBox h={h} loadStyle={loadStyle} today={today} />}
          <TestBox test={test} loadStyle={loadStyle} />
          {card ? (
            <RealButton title="Test now" disabled={busy} onPress={testNow} />
          ) : (
            <P className="text-[14px] text-[#a1a1a6]">Do this test first in your next workout.</P>
          )}
          <RealButton
            variant="neutral"
            title="Set up without a test"
            disabled={busy}
            onPress={() => setSkipTest(true)}
          />
        </View>
      </Sheet>
    );

  return (
    <Sheet visible onClose={onClose} locked={busy}>
      <View className="gap-3">
        <View className="gap-0.5">
          <P className="text-xl" fontFamily="Rubik-SemiBold">
            Tendon plan
          </P>
          <P className="text-[15px] text-[#a1a1a6]">{exercise.name}</P>
        </View>
        {showHistory && <HistoryBox h={h} loadStyle={loadStyle} today={today} />}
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
        <P className="text-[14px] text-[#a1a1a6]">{planRuleLine(form, regions, today, why)}</P>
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
