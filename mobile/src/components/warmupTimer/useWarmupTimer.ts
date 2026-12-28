import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isBothWays } from "../../db/seed/library";
import { skipSet } from "../../db/workoutSession";
import { logTimedSet, makeSectionTimed } from "../../db/warmupTimer";
import type { LoadStyle, Section } from "../../db/types";
import {
  COUNTDOWN_LEAD_SEC,
  playRestCountdown,
  prepareRestCountdown,
  startsCountdown,
  stopRestCountdown,
} from "../../workout/restSound";
import {
  adjust as adjustClock,
  back as backClock,
  elapsedMs,
  getReadyLeft,
  GET_READY_SEC,
  partAt,
  pause as pauseClock,
  resume as resumeClock,
  rightSeconds,
  skip as skipClock,
  start,
  tick,
  wayAt,
  type ClockLog,
  type ClockState,
} from "../../workout/warmupTimer/clock";
import {
  relocate,
  secondsLeft,
  stepKey,
  stepSeconds,
  type Step,
} from "../../workout/warmupTimer/queue";
import {
  clearTimer,
  loadBreakSec,
  loadTimer,
  saveBreakSec,
  saveTimer,
} from "../../workout/warmupTimer/store";

const KEEP_AWAKE_TAG = "warmup-timer";

/** One section's steps, as the screen builds them on every reload */
export type SectionSteps = {
  /** The steps not done yet */
  steps: Step[];
  /** Every step, done ones too, for "3 of 8" */
  allSteps: Step[];
  /** Sets logged (not skipped) among `allSteps`, for the done screen's "8 of 8 logged" */
  logged: number;
};

const NO_STEPS: SectionSteps = { steps: [], allSteps: [], logged: 0 };

/**
 * The section timer on the workout screen (it started as the warm-up timer): it plays one
 * section's rows. Steps come from the screen (rebuilt on every reload); the clock lives here.
 * `view` is "full" while it runs (and on the done screen), "bar" when paused, null when off.
 */
export const useWarmupTimer = ({
  workoutId,
  active,
  historyReady,
  sections,
  loadStyleOf,
  bodyweightKg,
  reload,
  onDone,
}: {
  workoutId: string;
  /** The workout is active and can be edited; a finished one never shows the timer */
  active: boolean;
  /** Last time's sets have loaded, so the steps have the card's full row counts */
  historyReady: boolean;
  /** Each section's steps; the one playing is used */
  sections: Partial<Record<Section, SectionSteps>>;
  loadStyleOf: (workoutExerciseId: string) => LoadStyle;
  bodyweightKg: number | null;
  reload: () => unknown;
  /** The done screen's Back to list: the section that was played */
  onDone: (section: Section) => void;
}) => {
  const [section, setSection] = useState<Section>("warmup");
  const sectionRef = useRef(section);
  sectionRef.current = section;
  const { steps: pending, allSteps, logged } = sections[section] ?? NO_STEPS;
  const sectionsRef = useRef(sections);
  sectionsRef.current = sections;
  /** Logged steps played again with ⏮, until they're logged again */
  const [replay, setReplay] = useState<ReadonlySet<string>>(new Set());
  const pendingKeys = useMemo(() => new Set(pending.map(stepKey)), [pending]);
  const pendingRef = useRef(pendingKeys);
  pendingRef.current = pendingKeys;
  /** What the clock plays: the steps not done yet, and any played again, in the card order */
  const steps = useMemo(
    () =>
      replay.size
        ? allSteps.filter(s => pendingKeys.has(stepKey(s)) || replay.has(stepKey(s)))
        : pending,
    [allSteps, pending, pendingKeys, replay]
  );
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const allStepsRef = useRef(allSteps);
  allStepsRef.current = allSteps;
  /** Shrunk to the bar (⌄); a pause from ❚❚ or ⓘ stays full screen */
  const [minimized, setMinimized] = useState(false);
  /** When the "Get ready" 3 · 2 · 1 before a resume started (ms), and the number it shows */
  const [readyFrom, setReadyFrom] = useState<number | null>(null);
  const [getReady, setGetReady] = useState<number | null>(null);
  // Callbacks from the screen change on every render; held in refs so the interval and the done
  // timeout don't restart after each logged set
  const loadStyleRef = useRef(loadStyleOf);
  loadStyleRef.current = loadStyleOf;
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const clockRef = useRef<ClockState | null>(null);
  const startedAt = useRef<number>(Date.now());
  const pausedSteps = useRef<Step[]>(steps);
  /** Last tick's part and its seconds left, for the 3·2·1 beeps; its way, for the turn's buzz */
  const prevPart = useRef<{ part: string; left: number; way?: string } | null>(null);
  const [clock, setClock] = useState<ClockState | null>(null);
  const [left, setLeft] = useState(0);
  /** Seconds into the running phase, for the ring and a per-side step's part */
  const [elapsed, setElapsed] = useState(0);
  /** What a (paused) clock shows; a running one follows on each tick */
  const display = (c: ClockState | null) => {
    if (!c || c.phase === "done") {
      setLeft(0);
      setElapsed(0);
      return;
    }
    const e = elapsedMs(c, Date.now()) / 1000;
    setElapsed(e);
    setLeft(Math.max(0, Math.ceil(c.length + (c.gap ?? 0) - e)));
  };
  const [breakSec, setBreakSecState] = useState(loadBreakSec);
  const [finished, setFinished] = useState<number | null>(null);

  const writeLogs = useCallback(
    (logs: ClockLog[]) => {
      for (const log of logs)
        logTimedSet(
          log.workoutExerciseId,
          log.setNumber,
          log.sides,
          loadStyleRef.current(log.workoutExerciseId),
          bodyweightKg
        );
      if (logs.length) {
        const keys = new Set(logs.map(stepKey));
        setReplay(r => (r.size ? new Set([...r].filter(k => !keys.has(k))) : r));
        reloadRef.current();
      }
    },
    [bodyweightKg]
  );

  /** The one place the clock changes: ref, render and saved state */
  const commit = useCallback(
    (next: ClockState | null) => {
      clockRef.current = next;
      setClock(next);
      if (next && next.phase !== "done")
        saveTimer(workoutId, sectionRef.current, next, startedAt.current);
      else clearTimer();
    },
    [workoutId]
  );

  // A reopened workout: catch a running timer up to now (logging what ended), then show it paused.
  // Waits for last time's sets, or a step past the routine's planned sets would look gone
  useEffect(() => {
    // Not when a timer started meanwhile: it is already running here
    if (!historyReady || clockRef.current) return;
    const saved = loadTimer(workoutId);
    if (!saved) return;
    // Paused, then the workout was finished: the timer is over
    if (!active) {
      clearTimer();
      return;
    }
    startedAt.current = saved.startedAt;
    sectionRef.current = saved.section;
    setSection(saved.section);
    const savedSteps = sectionsRef.current[saved.section]?.steps ?? [];
    stepsRef.current = savedSteps;
    const now = Date.now();
    const t = tick(saved.state, savedSteps, loadBreakSec(), saved.state.pausedAt ?? now);
    writeLogs(t.logs);
    pausedSteps.current = savedSteps;
    setLeft(t.left);
    setElapsed(t.elapsed);
    setMinimized(true);
    commit(t.state.phase === "done" ? null : pauseClock(t.state, now));
    // Only on opening the workout, once its history is in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workoutId, historyReady]);

  // Loads the 3 · 2 · 1 beeps ahead, so the first countdown isn't lost to a sound still loading
  useEffect(() => {
    prepareRestCountdown().catch(() => {});
  }, []);

  const runTick = useCallback(() => {
    const c = clockRef.current;
    if (!c || c.phase === "done" || c.pausedAt != null) return;
    const t = tick(c, stepsRef.current, breakSec, Date.now());
    writeLogs(t.logs);
    // The 3·2·1 leads into what comes next: the end of the break before a step, a per-side step's
    // switch, and a step's own end only when no break (or one too short for it) follows
    const part = partAt(t.state, t.elapsed);
    const at = stepsRef.current.findIndex(s => stepKey(s) === t.state.key);
    const noBreakAfter = breakSec <= COUNTDOWN_LEAD_SEC || at === stepsRef.current.length - 1;
    const prev = prevPart.current?.part === part.part ? prevPart.current.left : null;
    if (part.part === "switch" && prevPart.current?.part === "left")
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (
      (part.part === "rest" ||
        part.part === "switch" ||
        ((part.part === "both" || part.part === "right") && noBreakAfter)) &&
      startsCountdown(prev, part.left)
    ) {
      playRestCountdown();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    // A both-ways drill's halfway: a buzz as "Change direction" shows
    const step = stepsRef.current.find(s => stepKey(s) === t.state.key);
    const way =
      t.state.phase === "step" && step && isBothWays(step.exerciseId)
        ? wayAt(part, t.state.firstWay)
        : null;
    if (
      way?.way === "other" &&
      prevPart.current?.part === part.part &&
      prevPart.current.way === "one"
    )
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    prevPart.current = { part: part.part, left: part.left, way: way?.way };
    setLeft(t.left);
    setElapsed(t.elapsed);
    if (t.state.phase === "done") {
      commit(t.state);
      setFinished(Math.round((Date.now() - startedAt.current) / 1000));
    } else if (t.state.phase !== c.phase || t.state.key !== c.key) commit(t.state);
    else clockRef.current = t.state;
  }, [breakSec, commit, writeLogs]);

  const running = !!clock && clock.phase !== "done" && clock.pausedAt == null;
  useEffect(() => {
    if (!running) return;
    runTick();
    const id = setInterval(runTick, 250);
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      clearInterval(id);
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [running, runTick]);

  /** Closes the done screen ("Warm-up done · 7:40"), which stays until a button closes it */
  const closeDone = () => {
    setFinished(null);
    commit(null);
  };
  /** The done screen's Back to list: closes it and goes to the next section */
  const backToList = () => {
    closeDone();
    onDoneRef.current(sectionRef.current);
  };

  /**
   * A section's Play: its rows become timed the first time, then "Get ready" 3 · 2 · 1 and its
   * first step left runs. The clock waits paused on that step through the countdown, as on a resume
   */
  const startTimer = (play: Section) => {
    makeSectionTimed(workoutId, play);
    reloadRef.current();
    sectionRef.current = play;
    setSection(play);
    stepsRef.current = sectionsRef.current[play]?.steps ?? [];
    startedAt.current = Date.now();
    prevPart.current = null;
    setReplay(new Set());
    setMinimized(false);
    const now = Date.now();
    const c = start(stepsRef.current, now);
    if (c.phase === "done") {
      display(c);
      return commit(c);
    }
    const waiting = pauseClock(c, now);
    pausedSteps.current = stepsRef.current;
    display(waiting);
    commit(waiting);
    setReadyFrom(now);
  };
  /** ❚❚ (and ⓘ): the clock stops, the player stays full screen. It also calls off a Get ready. */
  const pause = () => {
    setReadyFrom(null);
    const c = clockRef.current;
    if (!c) return;
    pausedSteps.current = stepsRef.current;
    commit(pauseClock(c, Date.now()));
    display(pauseClock(c, Date.now()));
  };
  /** ⌄: paused and shrunk to the bar over the workout list */
  const minimize = () => {
    pause();
    setMinimized(true);
  };
  /**
   * The clock as it stands now. A paused clock's step may be gone (the workout changed while
   * paused): it moves to that step again, or the next one left; null when none is left.
   */
  const current = (): ClockState | null => {
    const c = clockRef.current;
    if (!c || c.pausedAt == null) return c;
    const key = relocate(pausedSteps.current, c.key, stepsRef.current);
    if (!key) return null;
    return key === c.key
      ? c
      : {
          ...start(
            stepsRef.current.filter(s => stepKey(s) === key),
            c.pausedAt
          ),
          pausedAt: c.pausedAt,
        };
  };
  /** Resume (❚❚'s ▶, ⓘ closed, the bar's ▶): full screen, "Get ready" 3 · 2 · 1, then it plays */
  const resume = () => {
    if (clockRef.current?.pausedAt == null) return;
    setMinimized(false);
    setReadyFrom(Date.now());
  };
  /** Ends Get ready and runs the clock from where it was */
  const playNow = () => {
    setReadyFrom(null);
    const c = current();
    if (!c) return commit(null);
    prevPart.current = null;
    commit(resumeClock(c, Date.now()));
  };
  /** Get ready's Skip: plays straight away, without the rest of the 3 · 2 · 1 or its beeps */
  const skipGetReady = () => {
    if (readyFrom == null) return;
    stopRestCountdown();
    playNow();
  };
  // The Get ready countdown: a tap and its number each second, the beeps landing on 2 · 1 · go
  // (playRestCountdown's lead), then the clock runs from where it was
  useEffect(() => {
    if (readyFrom == null) {
      setGetReady(null);
      return;
    }
    let shown: number | null = null;
    // Once, from the second the beeps lead in at; a busy frame that skips that second still beeps
    let beeped = false;
    const step = () => {
      const n = getReadyLeft(readyFrom, Date.now());
      if (n === shown) return;
      shown = n;
      if (!beeped && n > 0 && n <= GET_READY_SEC - COUNTDOWN_LEAD_SEC + 1) {
        beeped = true;
        playRestCountdown();
      }
      if (n > 0) {
        setGetReady(n);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        return;
      }
      playNow();
    };
    step();
    const id = setInterval(step, 100);
    return () => clearInterval(id);
    // `current` and `commit` read refs; the countdown restarts only for a new resume
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyFrom]);
  /**
   * ⏮: restarts the step, or in its first 3 s goes to the step before. A logged step played again
   * replaces its set when it ends (logTimedSet), so it isn't logged twice.
   */
  const back = () => {
    const c = current();
    if (!c) return commit(null);
    const next = backClock(c, allStepsRef.current, Date.now());
    if (next === c) return;
    if (!pendingRef.current.has(next.key)) setReplay(r => new Set([...r, next.key]));
    prevPart.current = null;
    commit(next);
    display(next);
  };
  /**
   * − / + 5 s: this run only, for a transition that took long. The row's seconds stay as they are,
   * today and in the routine; the set logs the seconds the clock ran (clock.ts).
   */
  const adjust = (delta: number) => {
    const c = current();
    if (!c) return commit(null);
    const step = stepsRef.current.find(s => stepKey(s) === c.key);
    const next = adjustClock(c, delta, Date.now(), !!step && isBothWays(step.exerciseId));
    if (next === c) return;
    commit(next);
    // A paused clock doesn't tick, so its shown time follows here
    display(next);
  };
  const skip = () => {
    const c = current();
    if (!c) return commit(null);
    const s = skipClock(c, stepsRef.current, breakSec, Date.now());
    // A step played again with ⏮ is logged already: ⏭ only moves on
    if (s.skipped && pendingRef.current.has(c.key)) {
      skipSet(s.skipped);
      reloadRef.current();
    }
    if (replay.has(c.key)) setReplay(r => new Set([...r].filter(k => k !== c.key)));
    if (s.state.phase === "done") setFinished(Math.round((Date.now() - startedAt.current) / 1000));
    commit(s.state);
    display(s.state);
  };
  const stop = () => {
    setReadyFrom(null);
    commit(null);
    display(null);
    setReplay(new Set());
    setMinimized(false);
  };
  const setBreakSec = (sec: number) => {
    saveBreakSec(sec);
    setBreakSecState(loadBreakSec());
  };

  const index = clock ? steps.findIndex(s => stepKey(s) === clock.key) : -1;
  const inBreak = clock?.phase === "break";
  // In a break, `left` is the break's; the step after it hasn't started
  const totalLeft =
    index < 0
      ? 0
      : secondsLeft(steps, index, inBreak ? stepSeconds(steps[index]) : left, breakSec) +
        (inBreak ? left : 0);
  // The same to the fraction of a second, for the header bar to fill smoothly
  const phaseLeft =
    clock && clock.phase !== "done" ? Math.max(0, clock.length + (clock.gap ?? 0) - elapsed) : 0;
  const exactLeft =
    index < 0
      ? 0
      : secondsLeft(steps, index, inBreak ? stepSeconds(steps[index]) : phaseLeft, breakSec) +
        (inBreak ? phaseLeft : 0);
  const sectionSec = allSteps.length
    ? secondsLeft(allSteps, 0, stepSeconds(allSteps[0]), breakSec)
    : 0;
  const part = clock ? partAt(clock, elapsed) : null;
  const shownStep = index >= 0 ? steps[index] : null;
  const way =
    part && clock?.phase === "step" && shownStep && isBothWays(shownStep.exerciseId)
      ? wayAt(part, clock.firstWay)
      : null;
  // How the ring and the header bar move on from this tick, per second of running clock, so the
  // UI thread can move them without waiting for the next tick (logging a set can hold JS up). A
  // both-ways drill runs one ring per half.
  const ringLength = way?.length ?? part?.length;
  const ringRate = running && ringLength ? 1 / ringLength : 0;

  return {
    view: !active
      ? null
      : finished != null
        ? ("full" as const)
        : !clock || clock.phase === "done"
          ? null
          : minimized
            ? ("bar" as const)
            : ("full" as const),
    /** Paused in place (❚❚ or ⓘ), or in the bar; not while Get ready counts down */
    paused: clock?.pausedAt != null && getReady == null,
    /** The Get ready 3 · 2 · 1 before a resume, or null */
    getReady,
    skipGetReady,
    /** The section playing (or last played) */
    section,
    phase: clock?.phase ?? null,
    /** Null when the saved step is gone (the bar then shows "Warm-up" and Resume finds the next) */
    step: index >= 0 ? steps[index] : null,
    /** The step after `step` (in a break, `step` is the one the break leads to) */
    next: index >= 0 ? (steps[index + 1] ?? null) : null,
    position: clock ? allSteps.findIndex(s => stepKey(s) === clock.key) + 1 : 0,
    total: allSteps.length,
    left,
    /** Where the step is: its part (a per-side step's left, switch, right), that part's seconds
     * left, and how much of its ring has run */
    part,
    /** A both-ways drill's half (one way, then the other): its seconds left and ring; null otherwise */
    way,
    /** A per-side step's right side in seconds, for the Next card's "Switch sides" */
    rightSec: clock ? rightSeconds(clock) : null,
    totalLeft,
    /** How much of the whole section has run, 0–1, by time (breaks included) */
    sectionProgress: sectionSec ? Math.min(1, Math.max(0, 1 - exactLeft / sectionSec)) : 0,
    /** When `part` and `sectionProgress` were read (ms since epoch), and how fast each moves on
     * from there while the clock runs: the ring's per second (0 in the switch; each side runs its
     * own ring) and the section's per second */
    motion: {
      at: clock ? clock.phaseStart + elapsed * 1000 : 0,
      ringRate,
      sectionRate: running && sectionSec ? 1 / sectionSec : 0,
    },
    breakSec,
    finishedSec: finished,
    logged,
    startTimer,
    closeDone,
    backToList,
    pause,
    minimize,
    resume,
    back,
    adjust,
    skip,
    stop,
    setBreakSec,
  };
};
