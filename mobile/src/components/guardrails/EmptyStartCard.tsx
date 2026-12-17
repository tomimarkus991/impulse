import React, { useEffect, useState } from "react";
import { loadWorkoutTitles } from "../../db/workoutSession";
import { runDay, runTag } from "../../workout/guardrails/empty";
import type { Watched } from "../../workout/guardrails/index";
import { VERSIONS, type LightVersion } from "../../workout/lightVersion";
import { Battery } from "../workout/Battery";
import { SEVERITY_COLOR } from "./colors";
import { StartCardShell, Strip, TagPill, Tile } from "./StartCardParts";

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
    <StartCardShell
      color={SEVERITY_COLOR[w.severity]}
      title={w.title}
      text={`Your last ${runs.length || 3} workouts were rough. Recovery is behind, so go lighter today.`}
      actions={LIGHT.map((v, i) => ({
        label: v.label,
        effect: v.rule,
        onPress: () => onVersion(v.value),
        main: i === 0,
      }))}
      keep="Train as planned"
      onKeep={onKeep}
    >
      {runs.length > 0 && (
        <Strip>
          {runs.map(r => {
            const tag = runTag(r);
            return (
              <Tile
                key={r.workoutId}
                top={runDay(r.startedAt, now)}
                name={titles.get(r.workoutId) ?? "Workout"}
                pill={
                  <TagPill
                    text={tag.text}
                    color={tag.color}
                    icon={tag.battery ? <Battery level={tag.battery} width={18} /> : undefined}
                  />
                }
              />
            );
          })}
        </Strip>
      )}
    </StartCardShell>
  );
};
