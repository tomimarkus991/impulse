import { format } from "date-fns";
import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { cachedEquipment, cachedProgressSets } from "../../db/historyCache";
import { libraryLoadStep } from "../../db/seed/library";
import type { SelectExercise } from "../../db/types";
import { useLoadPlans } from "../../hooks/useLoadPlans";
import { fromYmd, ymd } from "../../workout/guardrails/history";
import { loadStepFor } from "../../workout/loadCard";
import { canPlanLoad, lastWorkoutKg, planClimb, type LoadPlan } from "../../workout/loadPlan";
import { fillBodyweight } from "../../workout/progress/strength";
import type { BandInfo, ProgressSet } from "../../workout/progress/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { TendonPlanSheet } from "../workout/TendonPlanSheet";

const PLAN_GREEN = "#1f2a22";
const PLAN_BORDER = "#3a5a42";

/**
 * "12.5 → 25 kg" and "+2.5 kg every week · 25 kg by Feb 8"; a bodyweight exercise's kg is added
 * kg, as the plan sheet writes it: "+10 → +25 kg"
 */
const planLines = (plan: LoadPlan, today: string, added: boolean) => {
  const kg = (n: number) => `${added ? "+" : ""}${n}`;
  const end = planClimb(plan, today).at(-1)!.date;
  const endDate = fromYmd(end);
  const when = format(
    endDate,
    endDate.getFullYear() === new Date().getFullYear() ? "MMM d" : "MMM d yyyy"
  );
  const every = plan.weeksPerStep === 1 ? "every week" : `every ${plan.weeksPerStep} weeks`;
  return {
    range: `${kg(plan.loadKg)} → ${kg(plan.targetKg)} kg`,
    pace:
      plan.loadKg >= plan.targetKg
        ? `At the target, ${kg(plan.targetKg)} kg`
        : `+${plan.stepKg} kg ${every} · ${kg(plan.targetKg)} kg by ${when}`,
  };
};

/**
 * A routine exercise's plan, in its open card: what the plan climbs and Edit, or Set up for a
 * weighted exercise. The plan is the exercise's, so a change here shows in every routine and
 * workout.
 */
export const PresetPlanSection = ({
  exercise,
  targetMin,
}: {
  exercise: SelectExercise;
  targetMin: number | null;
}) => {
  const { plans, reload } = useLoadPlans();
  const plan = plans.get(exercise.id);
  const [sets, setSets] = useState<ProgressSet[] | null>(null);
  const [bands, setBands] = useState<Map<string, BandInfo>>(new Map());
  const [editing, setEditing] = useState(false);

  // The exercise's past work sets: whether it is weighted, and a new plan's load and history
  useEffect(() => {
    let live = true;
    Promise.all([cachedProgressSets(), cachedEquipment()])
      .then(([all, equipment]) => {
        if (!live) return;
        setSets(fillBodyweight(all).filter(s => s.exerciseId === exercise.id));
        setBands(
          new Map(
            equipment.map(b => [
              b.id,
              { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength },
            ])
          )
        );
      })
      .catch(e => console.warn("Failed to load the exercise's sets for its plan", e));
    return () => {
      live = false;
    };
  }, [exercise.id]);

  if (!plan && !(sets && canPlanLoad(exercise.loadStyle, sets))) return null;
  const lines = plan ? planLines(plan, ymd(new Date()), exercise.loadStyle === "bodyweight") : null;

  return (
    <View>
      <P className="text-sm text-[#a1a1a6] mb-1.5">Plan</P>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={plan ? "Edit plan" : "Set up a plan"}
        disabled={!sets}
        onPress={() => setEditing(true)}
        className="flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl active:opacity-70"
        style={
          plan
            ? {
                backgroundColor: PLAN_GREEN,
                borderWidth: 1.5,
                borderColor: PLAN_BORDER,
                borderStyle: "solid",
              }
            : {
                backgroundColor: "#3a3a39",
                borderWidth: 1.5,
                borderColor: "#5a5a5c",
                borderStyle: "dashed",
              }
        }
      >
        <Icon name="flag" size={22} color={plan ? undefined : "#8e8e93"} />
        <View className="flex-1">
          <P className="text-[15px]" fontFamily="Rubik-SemiBold">
            {lines ? lines.range : "Set up a plan"}
          </P>
          <P className="text-[13px] text-[#a1a1a6]">
            {lines ? lines.pace : "Climb the kg a step every few weeks"}
          </P>
        </View>
        <P className="text-[14px] text-primary" fontFamily="Rubik-SemiBold">
          {plan ? "Edit ›" : "Set up ›"}
        </P>
      </Pressable>
      {editing && sets && (
        <TendonPlanSheet
          exercise={exercise}
          plan={plan}
          startLoadKg={lastWorkoutKg(sets)}
          defaultStepKg={loadStepFor(exercise.loadStepKg, libraryLoadStep(exercise.id))}
          history={sets}
          bands={bands}
          targetMin={targetMin}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            reload();
          }}
        />
      )}
    </View>
  );
};
