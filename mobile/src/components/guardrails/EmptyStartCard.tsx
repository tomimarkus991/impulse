import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { loadWorkoutTitles } from "../../db/workoutSession";
import { runDay, runTag } from "../../workout/guardrails/empty";
import type { Watched } from "../../workout/guardrails/index";
import { VERSIONS, type LightVersion } from "../../workout/lightVersion";
import { P } from "../P";
import { Battery } from "../workout/Battery";
import { RealButton } from "../ui/RealButton";
import { SEVERITY_COLOR } from "./colors";

const LIGHT = VERSIONS.filter(
  (v): v is (typeof VERSIONS)[number] & { value: LightVersion } => v.value !== "full"
);

/**
 * Running on empty at the start of a workout: the 3 low workouts that set it off (day, name and
 * the readiness or RPE that made each low), then Lighter or Minimum with what each changes, and a
 * quiet Train as planned (the override sheet).
 */
export const EmptyStartCard = ({
  warning: w,
  now,
  onVersion,
  onKeep,
}: {
  warning: Watched;
  now: Date;
  onVersion: (v: LightVersion) => void;
  onKeep: () => void;
}) => {
  const runs = w.runs ?? [];
  const [titles, setTitles] = useState<Map<string, string>>(new Map());
  const ids = runs.map(r => r.workoutId).join(",");
  useEffect(() => {
    let live = true;
    loadWorkoutTitles(ids ? ids.split(",") : []).then(t => live && setTitles(t));
    return () => {
      live = false;
    };
  }, [ids]);
  return (
    <View
      className="rounded-[18px] bg-[#222221] p-3 gap-1.5"
      style={{ borderLeftWidth: 3, borderLeftColor: SEVERITY_COLOR[w.severity] }}
    >
      <P className="text-[16px]" fontFamily="Rubik-SemiBold">
        {w.title}
      </P>
      <P className="text-[14px] text-[#a1a1a6]">
        Your last {runs.length || 3} workouts were rough. Recovery is behind, so go lighter today.
      </P>
      {runs.length > 0 && (
        <View className="flex-row gap-1.5 my-1.5">
          {runs.map(r => {
            const tag = runTag(r);
            return (
              <View
                key={r.workoutId}
                className="flex-1 items-center rounded-xl bg-[#2c2c2b] py-2 px-1"
              >
                <P className="text-[11px] uppercase tracking-wider text-[#a1a1a6]">
                  {runDay(r.startedAt, now)}
                </P>
                <P className="text-[14px] my-0.5" fontFamily="Rubik-SemiBold" numberOfLines={1}>
                  {titles.get(r.workoutId) ?? "Workout"}
                </P>
                <View className="flex-row items-center gap-1.5 rounded-lg bg-[#1a1a19] px-2 py-1">
                  {tag.battery && <Battery level={tag.battery} width={18} />}
                  <P
                    className="text-[12px]"
                    fontFamily="Rubik-SemiBold"
                    numberOfLines={1}
                    style={{ color: tag.color }}
                  >
                    {tag.text}
                  </P>
                </View>
              </View>
            );
          })}
        </View>
      )}
      <View className="flex-row gap-2">
        {LIGHT.map((v, i) => (
          <View key={v.value} className="flex-1">
            <RealButton
              size="pill"
              variant={i === 0 ? "primary" : "neutral"}
              title={v.label}
              accessibilityLabel={`${v.label}: ${v.rule}`}
              onPress={() => onVersion(v.value)}
            />
            <P className="text-[12px] text-[#a1a1a6] text-center mt-1">{v.rule}</P>
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        hitSlop={8}
        onPress={onKeep}
        className="self-center py-2 active:opacity-60"
      >
        <P className="text-[14px] text-[#a1a1a6]" fontFamily="Rubik-SemiBold">
          Train as planned
        </P>
      </Pressable>
    </View>
  );
};
