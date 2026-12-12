import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import Animated, { FadeIn, FadeOut, useReducedMotion } from "react-native-reanimated";
import { buildCatalogue } from "../../achievements/catalogue";
import { evaluate } from "../../achievements/evaluate";
import {
  badgesOf,
  popText,
  sessionSets,
  unlockedBySet,
  type PopText,
} from "../../achievements/setPop";
import { loadFinishedWorkouts } from "../../db/achievements";
import { loadEquipment } from "../../db/equipment";
import { loadExercises } from "../../db/exercises";
import { loadProgressSets } from "../../db/progressHistory";
import { toDraft, type SessionExercise } from "../../db/workoutSession";
import { P } from "../P";
import { Icon } from "../ui/Icon";

const SHOW_MS = 3000;

const loadHistory = async (workoutId: string) => {
  const [sets, exercises, equipment, workouts] = await Promise.all([
    loadProgressSets(),
    loadExercises(),
    loadEquipment(),
    loadFinishedWorkouts(),
  ]);
  return {
    // A reopened finished workout's own sets come from its cards instead
    sets: sets.filter(s => s.workoutId !== workoutId),
    exercises,
    badges: buildCatalogue(exercises),
    bands: new Map(
      equipment.map(b => [
        b.id,
        { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength },
      ])
    ),
    workouts: workouts.filter(w => w.id !== workoutId),
    /** A finished workout reopened to edit: its sets aren't new, so nothing pops */
    reopened: workouts.some(w => w.id === workoutId),
  };
};

/** Finished history doesn't change during a workout: loaded once per workout. */
let cached: { workoutId: string; history: ReturnType<typeof loadHistory> } | null = null;
const historyFor = (workoutId: string) => {
  if (cached?.workoutId !== workoutId) {
    const history = loadHistory(workoutId);
    // A failed load is tried again on the next set
    history.catch(() => {
      if (cached?.history === history) cached = null;
    });
    cached = { workoutId, history };
  }
  return cached.history;
};

/**
 * Spec 2.5: a gold pill above a set's ✓ when logging it unlocks a badge or its Shiny (a trophy and
 * "Pull-up +30 kg", "2 achievements"). It compares the exercise's skill and track badges over finished
 * history plus this card's sets, fades after 3 s with a light haptic, and never takes a touch.
 * Only a set logged while the row is open pops, not one already there when it mounted.
 */
export const SetPop = ({ we, setId }: { we: SessionExercise; setId: string | undefined }) => {
  const reduceMotion = useReducedMotion();
  const [text, setText] = useState<PopText | null>(null);
  const seen = useRef(setId);
  const warmup = we.section === "warmup";

  // Load ahead, so the first ✓ doesn't wait on the history
  useEffect(() => {
    if (!warmup) historyFor(we.workoutId).catch(() => {});
  }, [we.workoutId, warmup]);

  useEffect(() => {
    const before = seen.current;
    seen.current = setId;
    if (!setId || before || warmup) return;
    let live = true;
    historyFor(we.workoutId)
      .then(h => {
        if (h.reopened) return;
        const now = new Date();
        const card = {
          ...we,
          sets: we.sets.map(s => ({ ...s, segments: toDraft(s).segments })),
        };
        const states = evaluate({
          badges: badgesOf(h.badges, we.exerciseId),
          sets: [...h.sets, ...sessionSets(card, now.toISOString())],
          bands: h.bands,
          exercises: h.exercises,
          workouts: h.workouts,
          planned: [],
          illness: [],
          now,
        });
        const t = popText(unlockedBySet(states, setId), setId);
        if (!live || !t) return;
        setText(t);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      })
      .catch(e => console.warn("Set pop: achievements failed to load", e));
    return () => {
      live = false;
    };
    // Only a new set id matters; `we` is read as it is when that set appears
  }, [setId]);

  useEffect(() => {
    if (!text) return;
    const id = setTimeout(() => setText(null), SHOW_MS);
    return () => clearTimeout(id);
  }, [text]);

  if (!text) return null;
  return (
    <Animated.View
      pointerEvents="none"
      entering={reduceMotion ? undefined : FadeIn.duration(180)}
      exiting={reduceMotion ? undefined : FadeOut.duration(400)}
      className="absolute flex-row items-center gap-1 px-3 rounded-full h-7"
      style={{ right: 0, top: -26, backgroundColor: "#FFD60A", zIndex: 20, elevation: 8 }}
    >
      {/* One colour: a yellow trophy would vanish on the gold pill */}
      <Icon name={text.icon} size={14} color="#1c1c1e" />
      <P className="text-[13px] text-[#1c1c1e]" fontFamily="Rubik-Bold" numberOfLines={1}>
        {text.text}
      </P>
    </Animated.View>
  );
};
