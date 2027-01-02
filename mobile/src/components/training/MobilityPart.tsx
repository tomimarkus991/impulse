import { router } from "expo-router";
import React, { useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { ensureMobilityPreset } from "../../db/mobility";
import { loadPresets } from "../../db/presets";
import type { SelectExercise } from "../../db/types";
import { startWorkoutNow } from "../../db/workoutSession";
import { useEvent } from "../../hooks/EventContext";
import {
  findMobilityPreset,
  MOBILITY_ROUTINES,
  mobilityMinutes,
  mobilityTarget,
  mobilityTitle,
  type MobilityRoutine,
} from "../../workout/mobilityRoutines";
import { Picture } from "../exercises/ExercisePicture";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { cardLift, RealButton } from "../ui/RealButton";
import { Sheet, SheetScrollView } from "../ui/Sheet";
import { DrillInfo } from "../warmups/ReadyWarmupSheet";
import { ensureNoActiveWorkout } from "../workout/useStartWorkout";

const GREEN = "#4ade80";
const GREEN_BG = "#1f3a2c";

/** The drills it has in this library: one a library update dropped is left out */
const inLibrary = (routine: MobilityRoutine, byId: Map<string, SelectExercise>) => ({
  ...routine,
  drills: routine.drills.filter(d => byId.has(d.exerciseId)),
});

const RoutineCard = ({
  routine,
  minutes,
  inPresets,
  onPress,
}: {
  routine: MobilityRoutine;
  minutes: number;
  inPresets: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`${routine.title}, about ${minutes} minutes. ${routine.focus}${
      inPresets ? ". In your presets" : ""
    }`}
    onPress={onPress}
    className="flex-row items-center gap-3 p-3.5 mb-2.5 rounded-[18px] bg-[#2c2c2b] active:bg-[#353534]"
    style={cardLift}
  >
    <View
      className="items-center justify-center rounded-[12px]"
      style={{ width: 46, height: 46, backgroundColor: GREEN_BG }}
    >
      <P
        className="text-[17px] leading-[19px]"
        fontFamily="Rubik-SemiBold"
        style={{ color: GREEN }}
      >
        {minutes}
      </P>
      <P className="text-[10px] leading-[12px]" style={{ color: GREEN, opacity: 0.8 }}>
        min
      </P>
    </View>
    <View className="flex-1 min-w-0">
      <View className="flex-row items-center gap-2">
        <P className="shrink text-[17px]" fontFamily="Rubik-Medium" numberOfLines={1}>
          {routine.title}
        </P>
        {inPresets && (
          <View className="px-2 py-0.5 rounded-[8px]" style={{ backgroundColor: GREEN_BG }}>
            <P className="text-[11px]" fontFamily="Rubik-Medium" style={{ color: GREEN }}>
              In presets
            </P>
          </View>
        )}
      </View>
      <P className="text-[13px] text-[#8e8e93]" numberOfLines={1}>
        {routine.focus}
      </P>
    </View>
    <Icon name="chevron-right" size={16} color="#6b6b6e" />
  </Pressable>
);

/**
 * A routine's drills, each with its picture; tapping one shows its how-to. Play starts a workout
 * from the routine made for it and opens the guided timer. Once that routine is in the presets,
 * the sheet sends there instead: it's started and changed there.
 */
const MobilitySheet = ({
  routine,
  minutes,
  exercises,
  byId,
  inPresets,
  onPlay,
  onOpenPreset,
  onClose,
}: {
  routine: MobilityRoutine;
  minutes: number;
  exercises: SelectExercise[];
  byId: Map<string, SelectExercise>;
  inPresets: boolean;
  onPlay: () => void;
  onOpenPreset: () => void;
  onClose: () => void;
}) => {
  const [infoId, setInfoId] = useState<string | null>(null);
  const dismissInfo = useRef<(() => void) | null>(null);
  const info = infoId ? byId.get(infoId) : undefined;
  return (
    <Sheet
      visible
      tall
      fill
      onClose={onClose}
      stepBack={() => {
        if (!dismissInfo.current) return false;
        dismissInfo.current();
        return true;
      }}
    >
      <View className="flex-1">
        <SheetScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
          <View className="gap-0.5">
            <P className="text-[22px] text-white" fontFamily="Rubik-SemiBold">
              {`${routine.title} · ${minutes} min`}
            </P>
            <P className="text-[14px] text-[#a1a1a6]">{routine.focus}</P>
          </View>
          <View>
            {routine.drills.map(drill => {
              const exercise = byId.get(drill.exerciseId);
              if (!exercise) return null;
              return (
                <Pressable
                  key={drill.exerciseId}
                  accessibilityRole="button"
                  accessibilityHint="Shows how to do it"
                  onPress={() => setInfoId(exercise.id)}
                  className="flex-row items-center gap-3 py-2 active:opacity-70"
                  style={{ borderTopWidth: 1, borderTopColor: "#2c2c2e" }}
                >
                  <View className="overflow-hidden rounded-[10px]" style={{ width: 48 }}>
                    <Picture exercise={exercise} shape="square" />
                  </View>
                  <P className="flex-1 text-[16px] text-white" numberOfLines={2}>
                    {exercise.name}
                  </P>
                  <P className="text-[14px] text-[#a1a1a6]">
                    {mobilityTarget(drill, exercise.perSide)}
                  </P>
                </Pressable>
              );
            })}
          </View>
          {inPresets ? (
            <View className="gap-2.5">
              <P className="text-[14px] text-[#a1a1a6]">
                {`It's in your presets as "${mobilityTitle(routine)}". Start it there, and change it there.`}
              </P>
              <RealButton icon="presets" title="Open in presets" onPress={onOpenPreset} />
            </View>
          ) : (
            <RealButton icon="play" title="Play" onPress={onPlay} />
          )}
        </SheetScrollView>
        {info && (
          // Not keyed by the exercise: a step tapped on it swaps in place and keeps the page
          <DrillInfo
            exercise={info}
            all={exercises}
            onOpen={e => setInfoId(e.id)}
            onClose={() => setInfoId(null)}
            dismissRef={dismissInfo}
          />
        )}
      </View>
    </Sheet>
  );
};

/** The Training tab's Mobility part (roadmap 31): ready-made routines played on their own */
export const MobilityPart = ({ exercises }: { exercises: SelectExercise[] }) => {
  const { presets, setPresets, reloadEvents } = useEvent();
  const byId = new Map(exercises.map(e => [e.id, e]));
  const routines = MOBILITY_ROUTINES.map(r => inLibrary(r, byId)).filter(r => r.drills.length);
  const minutesOf = (routine: MobilityRoutine) => mobilityMinutes(routine, id => byId.get(id));
  const presetOf = (routine: MobilityRoutine) => findMobilityPreset(presets, routine);
  const [open, setOpen] = useState<MobilityRoutine | null>(null);
  const starting = useRef(false);

  const play = async (routine: MobilityRoutine) => {
    if (starting.current) return;
    starting.current = true;
    try {
      if (!(await ensureNoActiveWorkout(reloadEvents, () => setOpen(null)))) return;
      const preset = await ensureMobilityPreset(routine);
      const presets = await loadPresets();
      setPresets(presets);
      const { workoutId } = await startWorkoutNow(preset, presets);
      reloadEvents();
      setOpen(null);
      router.push({ pathname: "/workout/[id]", params: { id: workoutId, play: "main" } });
    } finally {
      starting.current = false;
    }
  };

  return (
    <ScrollView className="flex-1 px-5 pt-1">
      {routines.map(routine => (
        <RoutineCard
          key={routine.key}
          routine={routine}
          minutes={minutesOf(routine)}
          inPresets={!!presetOf(routine)}
          onPress={() => setOpen(routine)}
        />
      ))}
      <P className="pt-1 pb-8 text-[13px] text-center text-[#8e8e93]">
        Play starts a workout with the guided timer. It&apos;s logged like any workout.
      </P>
      {open && (
        <MobilitySheet
          routine={open}
          minutes={minutesOf(open)}
          exercises={exercises}
          byId={byId}
          inPresets={!!presetOf(open)}
          onPlay={() => play(open)}
          onOpenPreset={() => {
            const preset = presetOf(open);
            setOpen(null);
            if (preset) router.push(`/presets/${preset.id}`);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </ScrollView>
  );
};
