import { useEffect, useState } from "react";
import { View } from "react-native";
import { finishCelebration, shinyHere } from "../../achievements/celebrate";
import { contextLine } from "../../achievements/context";
import { byLevel, isNew } from "../../achievements/grid";
import { loadAchievements } from "../../achievements/load";
import { LEVEL_NAME } from "../../achievements/levels";
import type { BadgeState } from "../../achievements/types";
import type { ExerciseKind, LoadStyle } from "../../db/types";
import { formatSet } from "../../workout/formatSet";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { BadgeCard } from "../badges/BadgeCard";
import { FlipIn } from "../badges/FlipIn";
import type { HintRef } from "../hints/hintController";

/**
 * The badges this workout unlocked or made Shiny, highest level first, and each one's context
 * line ("3 reps · +30 kg · after 8 months at +20 kg"); empty while loading or when there are none.
 * `savedRpe` is the rating once it's written: the RPE is picked on this page, after the workout
 * finished, so Honest effort can only become new after that write. Re-runs when it changes.
 * `loaded` turns true once the first load settles (failed or not) and stays true.
 */
export const useWorkoutUnlocks = (workoutId: string, savedRpe: number | null) => {
  const [result, setResult] = useState<{
    unlocks: BadgeState[];
    context: Map<string, string>;
    loaded: boolean;
  }>({ unlocks: [], context: new Map(), loaded: false });
  useEffect(() => {
    let live = true;
    loadAchievements()
      .then(d => {
        if (!live) return;
        const unlocks = byLevel(d.states.filter(s => isNew(s, workoutId)));
        const bandNames = new Map([...d.bands.values()].map(b => [b.id, b.name]));
        const context = new Map<string, string>();
        for (const s of unlocks) {
          const shiny = shinyHere(s, workoutId);
          const setId = (shiny ? s.shinyBy : s.earnedBy)?.setId;
          const set = setId ? d.sets.find(x => x.setId === setId) : undefined;
          const ex = set ? d.exercises.find(e => e.id === set.exerciseId) : undefined;
          const setText =
            set && ex
              ? formatSet(
                  set.segments,
                  ex.kind as ExerciseKind,
                  ex.loadStyle as LoadStyle,
                  bandNames
                )
              : null;
          const line = contextLine(s, d.states, setText, shiny);
          if (line) context.set(s.badge.id, line);
        }
        setResult({ unlocks, context, loaded: true });
      })
      .catch(e => {
        console.warn("Finish page: achievements failed to load", e);
        if (live) setResult(r => (r.loaded ? r : { ...r, loaded: true }));
      });
    return () => {
      live = false;
    };
  }, [workoutId, savedRpe]);
  return result;
};

export const UnlockedSection = ({
  unlocks,
  context,
  workoutId,
  celebrate,
  topRef,
}: {
  unlocks: BadgeState[];
  context: Map<string, string>;
  workoutId: string;
  /** False when the results are reopened later: no flip, no haptic */
  celebrate: boolean;
  /** The badge coach mark's target (roadmap 9 ②): the top badge's card */
  topRef?: HintRef;
}) => {
  const { top, moment, rest } = finishCelebration(unlocks, workoutId);
  const line = top ? context.get(top.badge.id) : undefined;
  return (
    <View className="gap-3">
      {top && (
        <View
          ref={topRef}
          collapsable={false}
          className="items-center bg-[#2c2c2b] rounded-xl py-4 px-3"
        >
          {/* Advanced tilts live without a flip; Elite already turned over in the reveal */}
          <FlipIn key={top.badge.id} flip={celebrate && moment === "flip"}>
            {moment === "line" ? (
              <BadgeCard state={top} size="grid" width={120} />
            ) : (
              <BadgeCard state={top} size="large" width={180} />
            )}
          </FlipIn>
          <P className="text-[13px] uppercase text-[#8e8e93] mt-2" style={{ letterSpacing: 0.8 }}>
            {`Unlocked · ${LEVEL_NAME[top.badge.level]}`}
          </P>
          {line ? (
            <P className="text-[14px] text-[#a1a1a6] mt-1 text-center" numberOfLines={2}>
              {line}
            </P>
          ) : null}
        </View>
      )}
      {rest.map(s => {
        const comeback = shinyHere(s, workoutId);
        return (
          <View
            key={s.badge.id}
            className="flex-row items-center gap-3 bg-[#2c2c2b] rounded-xl px-3 py-2"
          >
            <BadgeCard state={s} size="thumb" width={32} />
            <View className="flex-1 flex-row items-center gap-1">
              <P className="flex-shrink text-[15px]" numberOfLines={1}>
                {comeback ? `Shiny comeback: ${s.badge.name}` : `New badge: ${s.badge.name}`}
              </P>
              {comeback && <Icon name="star" size={13} />}
            </View>
            <P className="text-[13px] text-[#8e8e93]">
              {comeback ? "Shiny" : LEVEL_NAME[s.badge.level]}
            </P>
          </View>
        );
      })}
    </View>
  );
};
