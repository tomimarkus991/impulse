import { format } from "date-fns";
import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { editPlan, exercisePlanRegions, startPlan, stopPlan } from "../../db/loadPlans";
import { loadLatestWeighIn } from "../../db/measurements";
import { isTendonHeavy } from "../../db/seed/library";
import type { LoadStyle, SelectExercise } from "../../db/types";
import {
  setSessionExerciseSets,
  setSessionPlannedRows,
  setWarmupPlan,
} from "../../db/workoutSession";
import { fromYmd, ymd } from "../../workout/guardrails/history";
import {
  kgText,
  MAX_WEEKS,
  MIN_STEP_KG,
  isLightTendonLift,
  nudgePlan,
  planClimb,
  planRules,
  workoutKgs,
  type LoadPlan,
  type PlanRule,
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
import { Icon, type IconName } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";
import { PlanClimbChart } from "./PlanClimbChart";

const GREY = "#a1a1a6";
const GREEN = "#30D158";
const BLUE = "#0A84FF";

/**
 * One value tile: its icon and label, − value + and the suggestion under it. A value at the
 * suggestion shows a green ✓ and why; off it, a "Use …" chip puts the suggestion back.
 */
const Tile = ({
  icon,
  label,
  value,
  unit,
  onStep,
  canDown,
  canUp = true,
  suggestion,
  onSuggest,
}: {
  icon: IconName;
  label: string;
  value: string;
  unit: string;
  onStep: (dir: 1 | -1) => void;
  canDown: boolean;
  canUp?: boolean;
  /** The suggested value as shown, and why; absent for none */
  suggestion?: { value: string; why: string; on: boolean };
  onSuggest: () => void;
}) => (
  <View
    className="flex-1 bg-[#2c2c2b] rounded-xl px-2.5 py-2 gap-1.5"
    style={suggestion && !suggestion.on ? { borderWidth: 1.5, borderColor: `${BLUE}66` } : null}
  >
    <View className="flex-row items-center gap-2">
      <Icon name={icon} size={20} />
      <P className="text-[16px] text-white" fontFamily="Rubik-SemiBold">
        {label}
      </P>
    </View>
    <View className="flex-row items-center justify-between">
      <StepButton
        icon="remove"
        size={32}
        label={`${label} down`}
        disabled={!canDown}
        onStep={() => onStep(-1)}
      />
      <View className="flex-row items-baseline gap-0.5 flex-shrink">
        <P
          className="text-[19px] text-white"
          fontFamily="Rubik-SemiBold"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {value}
        </P>
        <P className="text-[12px]" style={{ color: GREY }}>
          {unit}
        </P>
      </View>
      <StepButton
        icon="add"
        size={32}
        label={`${label} up`}
        disabled={!canUp}
        onStep={() => onStep(1)}
      />
    </View>
    {suggestion &&
      (suggestion.on ? (
        // Says outright that the value is the suggestion, then why in plain words
        <P className="text-[13px] leading-[17px]" style={{ color: "#a1a1a6" }} numberOfLines={3}>
          <P className="text-[13px]" style={{ color: GREEN }} fontFamily="Rubik-SemiBold">
            Suggested:
          </P>
          {` ${lowerFirst(suggestion.why)}`}
        </P>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Use the suggested ${label.toLowerCase()}: ${suggestion.value}. ${suggestion.why}`}
          hitSlop={6}
          onPress={onSuggest}
          className="self-start rounded-lg px-2 py-1 active:opacity-60"
          style={{ backgroundColor: `${BLUE}22` }}
        >
          <P className="text-[12px]" style={{ color: BLUE }} fontFamily="Rubik-Medium">
            Use {suggestion.value}
          </P>
        </Pressable>
      ))}
  </View>
);

/** "Two steps up" → "two steps up", to follow "Suggested:" */
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "A step counts when": a tile per rule, a tap shows why under them */
const Rules = ({ rules }: { rules: PlanRule[] }) => {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View className="gap-2">
      <P className="text-[16px] text-white" fontFamily="Rubik-SemiBold">
        A step counts when
      </P>
      <View className="flex-row flex-wrap justify-between gap-y-2">
        {rules.map((r, i) => (
          <Pressable
            key={r.text}
            accessibilityRole="button"
            accessibilityState={{ expanded: open === i }}
            accessibilityLabel={`${r.text}. Why`}
            onPress={() => setOpen(o => (o === i ? null : i))}
            className="flex-row items-center gap-2.5 rounded-xl px-2.5 py-3 min-h-[58px] active:opacity-60"
            style={{
              width: "49%",
              backgroundColor: open === i ? "#3a3a39" : "#2c2c2b",
            }}
          >
            <Icon name={r.icon} size={20} color={r.icon === "check-circle" ? GREEN : undefined} />
            <P className="text-[15px] flex-shrink">{r.text}</P>
          </Pressable>
        ))}
      </View>
      {open != null && rules[open] ? (
        <P className="text-[13px] leading-[18px]" style={{ color: GREY }}>
          {rules[open].why}
        </P>
      ) : (
        <P className="text-[13px]" style={{ color: GREY }}>
          Tap a rule to see why.
        </P>
      )}
    </View>
  );
};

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
 * Sets up a tendon plan (from the offer on the workout card) or changes one: a graph of the past and
 * the climb to the target, a tile per value (start, target, step, weeks a step) with its suggestion
 * and why, and the rules a step follows as tiles that tell why on a tap.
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
  /** After Test now planned the test rows; `index` is the test's work set (0-based) */
  onTested?: (index: number) => void;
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
  // A plan being changed keeps its load as the suggestion: a new load restarts its clock
  const suggested: PlanForm = plan ? { ...prefill.form, loadKg: plan.loadKg } : prefill.form;
  const reasons = plan ? { ...prefill.reasons, loadKg: "Where the plan is now" } : prefill.reasons;
  const [busy, setBusy] = useState(false);
  const regions = useMemo(() => exercisePlanRegions(exercise), [exercise]);
  const step = (field: keyof PlanForm) => (dir: 1 | -1) => setForm(f => nudgePlan(f, field, dir));

  const kgLabel = (kg: number) =>
    loadStyle === "external" ? `${kgText(kg)} kg` : `+${kgText(kg)} kg`;
  const kgValue = (kg: number) => (loadStyle === "external" ? kgText(kg) : `+${kgText(kg)}`);
  const hint = (field: keyof PlanForm, value: string) => ({
    value,
    why: reasons[field],
    on: form[field] === suggested[field],
  });
  /** The suggestion back in its field; the target stays a step above the load */
  const use = (field: keyof PlanForm) => () =>
    setForm(f => {
      const next = { ...f, [field]: suggested[field] };
      return { ...next, targetKg: Math.max(next.targetKg, next.loadKg + next.stepKg) };
    });
  const [past] = useState(() => workoutKgs(history, today));
  const climb = planClimb(form, today);
  const climbEnd = format(
    fromYmd(climb.at(-1)!.date),
    climb.at(-1)!.date.slice(0, 4) === today.slice(0, 4) ? "d MMM" : "d MMM yyyy"
  );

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
      if (onTested) onTested(index);
      else onSaved();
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
              Plan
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
            Plan
          </P>
          <P className="text-[15px] text-[#a1a1a6]">{exercise.name}</P>
        </View>
        <View className="bg-[#2c2c2b] rounded-xl px-2 pt-2.5 pb-1">
          <View className="flex-row items-center justify-between px-1">
            <P className="text-[13px]" style={{ color: GREY }}>
              Your climb
            </P>
            <P className="text-[13px]" style={{ color: GREEN }} fontFamily="Rubik-SemiBold">
              {climb.length > 1
                ? `${kgLabel(form.targetKg)} by ${climbEnd}`
                : `${kgLabel(form.targetKg)} now`}
            </P>
          </View>
          <PlanClimbChart past={past} climb={climb} bestKg={h.best?.kg ?? null} kgLabel={kgLabel} />
        </View>
        <View className="flex-row gap-2">
          <Tile
            icon="barbell"
            label="Start"
            value={kgValue(form.loadKg)}
            unit="kg"
            onStep={step("loadKg")}
            canDown={form.loadKg > 0}
            suggestion={hint("loadKg", kgLabel(suggested.loadKg))}
            onSuggest={use("loadKg")}
          />
          <Tile
            icon="flag"
            label="Target"
            value={kgValue(form.targetKg)}
            unit="kg"
            onStep={step("targetKg")}
            canDown={form.targetKg > form.loadKg + form.stepKg}
            suggestion={hint("targetKg", kgLabel(suggested.targetKg))}
            onSuggest={use("targetKg")}
          />
        </View>
        <View className="flex-row gap-2">
          <Tile
            icon="step"
            label="Step"
            value={kgText(form.stepKg)}
            unit="kg"
            onStep={step("stepKg")}
            canDown={form.stepKg > MIN_STEP_KG}
            suggestion={hint("stepKg", `${kgText(suggested.stepKg)} kg`)}
            onSuggest={use("stepKg")}
          />
          <Tile
            icon="calendar"
            label="Weeks a step"
            value={String(form.weeksPerStep)}
            unit="wk"
            onStep={step("weeksPerStep")}
            canDown={form.weeksPerStep > 1}
            canUp={form.weeksPerStep < MAX_WEEKS}
            suggestion={hint("weeksPerStep", `${suggested.weeksPerStep} wk`)}
            onSuggest={use("weeksPerStep")}
          />
        </View>
        <Rules rules={planRules(form, regions)} />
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
