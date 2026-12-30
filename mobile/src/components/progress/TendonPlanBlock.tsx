import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { exercisePlanRegions, loadPlanEvents } from "../../db/loadPlans";
import { libraryLoadStep } from "../../db/seed/library";
import type { SelectExercise } from "../../db/types";
import { useLoadPlans, usePlanSessions } from "../../hooks/useLoadPlans";
import { ymd } from "../../workout/guardrails/history";
import { loadStepFor } from "../../workout/loadCard";
import {
  canPlanLoad,
  lastWorkoutKg,
  planBlockText,
  planHistory,
  planProgress,
  planStatus,
  type PlanEventRow,
} from "../../workout/loadPlan";
import type { BandInfo, ProgressSet } from "../../workout/progress/types";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { TendonPlanSheet } from "../workout/TendonPlanSheet";

const GREEN = "#30D158";
const AMBER = "#FF9F0A";
const GREY = "#8e8e93";

/**
 * The exercise's tendon plan on its progress page: load → target, the pace, how far the current
 * step is and the plan's history, with Edit. Without an active plan: Set up for a weighted
 * exercise (an external load or kg in its history), and past plans' history.
 */
export const TendonPlanBlock = ({
  exercise,
  sets,
  bands,
}: {
  exercise: SelectExercise;
  /**
   * The exercise's work sets, oldest first, bodyweight filled in: whether it is weighted, and a
   * new plan's load and history
   */
  sets: ProgressSet[];
  bands: Map<string, BandInfo>;
}) => {
  const { plans, pain, reload } = useLoadPlans();
  const plan = plans.get(exercise.id);
  const sessions = usePlanSessions(plan ? [plan] : []).get(exercise.id);
  const [events, setEvents] = useState<PlanEventRow[]>([]);
  const [editing, setEditing] = useState(false);
  const regions = useMemo(() => exercisePlanRegions(exercise), [exercise]);

  // Reads again whenever the plans load (focus, a restore, a save here)
  useEffect(() => {
    let live = true;
    loadPlanEvents(exercise.id)
      .then(rows => live && setEvents(rows))
      .catch(e => console.warn("Failed to load tendon plan history", e));
    return () => {
      live = false;
    };
  }, [exercise.id, plans]);

  const today = ymd(new Date());
  const status = plan && sessions ? planStatus(plan, sessions, pain, regions, today) : null;
  const history = planHistory(events, exercise.loadStyle);
  const canSetUp = canPlanLoad(exercise.loadStyle, sets);
  if (!plan && !canSetUp && !history.length) return null;
  const text = plan && status ? planBlockText(plan, status, today, exercise.loadStyle) : null;
  const held = status?.kind === "held";

  return (
    <View className="bg-[#2c2c2b] rounded-xl px-3 py-2.5 gap-2">
      <View className="flex-row items-center justify-between min-h-[36px]">
        <P className="text-[15px]" fontFamily="Rubik-SemiBold">
          Plan
        </P>
        {plan ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit plan"
            hitSlop={8}
            onPress={() => setEditing(true)}
            className="active:opacity-60"
          >
            <P className="text-[15px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
              Edit
            </P>
          </Pressable>
        ) : (
          canSetUp && (
            <RealButton
              variant="neutral"
              size="pillSm"
              title="Set up"
              accessibilityLabel="Set up a plan"
              onPress={() => setEditing(true)}
            />
          )
        )}
      </View>
      {plan && status && text && (
        <View className="gap-2">
          <View className="flex-row items-baseline justify-between gap-2">
            <P className="text-[18px]" fontFamily="Rubik-SemiBold">
              {text.range}
            </P>
            <P className="text-[13px]" style={{ color: GREY }}>
              {text.pace}
            </P>
          </View>
          <View className="h-1.5 rounded-full bg-[#3a3a39] overflow-hidden">
            <View
              className="h-full rounded-full"
              style={{
                width: `${planProgress(plan, status) * 100}%`,
                backgroundColor: held ? AMBER : GREEN,
              }}
            />
          </View>
          <P className="text-[13px]" style={{ color: held ? AMBER : GREY }}>
            {text.next}
          </P>
        </View>
      )}
      {history.length > 0 && (
        <View className={plan ? "border-t border-[#3a3a39] pt-1.5" : undefined}>
          {history.map(h => (
            <View key={h.id} className="flex-row items-baseline gap-2.5 py-0.5">
              <P className="text-[13px] w-[92px]" style={{ color: GREY }}>
                {h.date}
              </P>
              <P className="text-[14px] flex-1">{h.text}</P>
            </View>
          ))}
        </View>
      )}
      {editing && (
        <TendonPlanSheet
          exercise={exercise}
          plan={plan}
          startLoadKg={lastWorkoutKg(sets)}
          defaultStepKg={loadStepFor(exercise.loadStepKg, libraryLoadStep(exercise.id))}
          history={sets}
          bands={bands}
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
