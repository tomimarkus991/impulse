import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { loadSkipHint, saveSkipHint } from "../../settings/skipHint";
import {
  markShown,
  markStopped,
  markSwipeSkip,
  skipHintPhase,
  type HintRow,
  type SkipHintState,
  type SkipHintTarget,
} from "../../workout/skipHint";
import { useHintSlot } from "../hints/hintSlot";

/**
 * The swipe-to-skip hint on the workout screen (roadmap 9 ③). Its phase is worked out once, when
 * the workout opens; `active` is checked on every render, so finishing the workout here hides it.
 * The caption never claims the hint slot (piece ②): it hides while a coach mark holds it and comes
 * back after, which stores nothing.
 */
export const useSkipHint = (workoutId: string, active: boolean, row: HintRow | null) => {
  const reduceMotion = useReducedMotion();
  const slot = useHintSlot();
  const [opened] = useState(() => {
    const stored = loadSkipHint();
    return {
      workoutId,
      stored,
      phase: active ? skipHintPhase(stored, workoutId, new Date()) : null,
    };
  });
  const phase = opened.workoutId === workoutId ? opened.phase : null;
  // Read on open; every mark updates it here, then writes it, so a later write never undoes one
  const state = useRef<SkipHintState>(opened.stored);
  /** ✕ tapped or a set skipped by swipe: no caption for the rest of this visit */
  const [closed, setClosed] = useState(false);
  /** Once per workout, even when the card remounts its rows */
  const [peekPlayed, setPeekPlayed] = useState(false);
  const counted = useRef(false);

  const update = (mark: (s: SkipHintState, now: Date) => SkipHintState) => {
    state.current = mark(state.current, new Date());
    saveSkipHint(state.current);
  };

  const showing = active && phase != null && row != null && slot === null && !closed;
  // The workout counts the first time the caption shows in it: no hint row or no free slot, no count
  useEffect(() => {
    if (!showing || counted.current) return;
    counted.current = true;
    update((s, now) => markShown(s, phase, workoutId, now));
  }, [showing, phase, workoutId]);

  const target: SkipHintTarget | null =
    showing && row
      ? {
          ...row,
          peek: !reduceMotion && !peekPlayed,
          onPeeked: () => setPeekPlayed(true),
          onClose: () => {
            if (!active) return;
            setClosed(true);
            update((s, now) => markStopped(s, phase, workoutId, now));
          },
        }
      : null;

  return {
    /** For the card with the hint row, or null: the caption and peek show only while it is set */
    target,
    /** A set skipped with the Skip behind its row. Counts only on a workout in progress */
    swiped: () => {
      if (!active) return;
      update((s, now) => markSwipeSkip(s, phase, workoutId, now));
      setClosed(true);
    },
  };
};
