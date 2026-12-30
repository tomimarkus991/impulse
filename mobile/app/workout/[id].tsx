import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Alert, KeyboardAvoidingView, Pressable, View } from "react-native";
import Animated, {
  Easing,
  LinearTransition,
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { startSettings, type SetSettings } from "../../src/workout/settings";
import { exerciseSettings } from "../../src/db/exerciseSettings";

// Cards and rows below glide into place when a card collapses or the header resizes
const GLIDE = LinearTransition.duration(450).easing(Easing.inOut(Easing.cubic));
import { EquipmentForm } from "../../src/components/equipment/EquipmentForm";
import { ExerciseForm } from "../../src/components/exercises/ExerciseForm";
import { ExercisePicker } from "../../src/components/exercises/ExercisePicker";
import { P } from "../../src/components/P";
import { Field } from "../../src/components/ui/Field";
import { MENU_TINT, PopoverMenu, PopoverMenuItem } from "../../src/components/ui/PopoverMenu";
import { AskSheet } from "../../src/components/ui/AskSheet";
import { RealButton } from "../../src/components/ui/RealButton";
import { useAnySheetOpen } from "../../src/components/ui/openSheets";
import { Sheet } from "../../src/components/ui/Sheet";
import { StepRow } from "../../src/components/templates/TemplateItemCard";
import { BodyweightSheet } from "../../src/components/workout/BodyweightSheet";
import { SetRestSheet } from "../../src/components/workout/SetRestSheet";
import {
  AddExerciseRow,
  CardHandlers,
  ExerciseCard,
  WarmupAddRow,
  type TargetLine,
} from "../../src/components/workout/ExerciseCard";
import {
  applyTargetInWorkout,
  keepTargetHint,
  loadTargetHints,
  undoUsedTarget,
  type ItemTargetHint,
  type UsedTarget,
} from "../../src/db/targetHints";
import { retargetRows, shortTarget, targetHintText } from "../../src/workout/targetHint";
import {
  ExerciseMenuSheet,
  type PlanChanges,
} from "../../src/components/workout/ExerciseMenuSheet";
import { AddWarmupSheet } from "../../src/components/workout/AddWarmupSheet";
import { SkipSetSheet } from "../../src/components/workout/SkipSetSheet";
import { WarmupMenuSheet } from "../../src/components/workout/WarmupMenuSheet";
import { WarmupStepSheet } from "../../src/components/workout/WarmupStepSheet";
import { SwapSetsSheet } from "../../src/components/workout/SwapSetsSheet";
import { DiscardWorkoutSheet } from "../../src/components/workout/DiscardWorkoutSheet";
import { StopTrainingSheet } from "../../src/components/workout/StopTrainingSheet";
import { EaseOffSheet, type EaseChoice } from "../../src/components/workout/EaseOffSheet";
import {
  easeOffFor,
  fixSpotOf,
  mildSetPain,
  spotOthers,
  type EaseOff,
} from "../../src/workout/easeOff";
import { severePain, todaySpots, type PainEntry } from "../../src/workout/pain";
import { EndWorkoutSheet } from "../../src/components/workout/EndWorkoutSheet";
import { FinishDock, FINISH_DOCK_HEIGHT } from "../../src/components/workout/FinishDock";
import { Toast, UNDO_MS, WorkoutToast } from "../../src/components/workout/WorkoutToast";
import { Storage } from "expo-sqlite/kv-store";
import {
  ReadyWarmupCard,
  WarmupGapLine,
  WARMUP_ORANGE,
} from "../../src/components/warmups/ReadyWarmupCard";
import { WarmupGapSheet } from "../../src/components/warmups/WarmupGapSheet";
import { gapLine, jointsOfExercise, warmupGap } from "../../src/workout/warmupCoverage";
import { removeTemplateItems } from "../../src/db/templates";
import { useWarmupTimer, type SectionSteps } from "../../src/components/warmupTimer/useWarmupTimer";
import { WarmupBar } from "../../src/components/warmupTimer/WarmupBar";
import { WarmupPlayer } from "../../src/components/warmupTimer/WarmupPlayer";
import { buildSteps, playMinutes, rowSeconds } from "../../src/workout/warmupTimer/queue";
import { ReadyWarmupSheet } from "../../src/components/warmups/ReadyWarmupSheet";
import { SpotWarmupCard, useSpotWarmupHidden } from "../../src/components/warmups/SpotWarmupCard";
import { useBodyRows } from "../../src/hooks/useBodyRows";
import { soreAgo, soreSpots, spotWarmupFor } from "../../src/workout/spotWarmups";
import {
  cardDone,
  type DrillCandidate,
  drillPool,
  nextDrill,
  poolOf,
  type SpotPool,
} from "../../src/workout/drillSwap";
import type { DrillSwap } from "../../src/components/workout/DrillSwapLine";
import { parseAreas } from "../../src/db/exercises";
import { skipSpotWarmup } from "../../src/db/spotLock";
import { spotLocks, type SpotLock } from "../../src/workout/guardrails/spotLock";
import {
  missingDrills,
  pickWarmup,
  READY_WARMUPS,
  readyWarmup,
  sheetStart,
  suggestReason,
  warmupFor,
  warmupMinutes,
  warmupsIn,
  type WarmupDrill,
} from "../../src/workout/readyWarmups";
import { CHEERS, NEW_EXERCISE_CHEERS, cheerAt } from "../../src/workout/cheers";
import { addedToast } from "../../src/workout/addedToast";
import { FinishPage } from "../../src/components/workout/FinishPage";
import { RunEditor } from "../../src/components/workout/RunEditor";
import { SetEditor } from "../../src/components/workout/SetEditor";
import { SetNoteSheet } from "../../src/components/workout/SetNoteSheet";
import { ReadinessCard } from "../../src/components/workout/ReadinessCard";
import { GuardrailLine } from "../../src/components/guardrails/GuardrailLine";
import { GuardrailStartCard } from "../../src/components/guardrails/GuardrailStartCard";
import { EmptyStartCard } from "../../src/components/guardrails/EmptyStartCard";
import { OverrideSheet } from "../../src/components/guardrails/OverrideSheet";
import {
  applyFixNow,
  undoGuardrailOnExercise,
  undoGuardrailOnWorkout,
} from "../../src/db/guardrailUndo";
import { useGuardrails } from "../../src/hooks/useGuardrails";
import { useLoadPlans, usePlanSessions } from "../../src/hooks/useLoadPlans";
import { dismissOffer, exercisePlanRegions, stepPlan } from "../../src/db/loadPlans";
import {
  tendonWork,
  offerFor,
  offerShows,
  offerStartKg,
  kgText,
  planBanner,
  planStatus,
  type PlanBanner,
} from "../../src/workout/loadPlan";
import { ymd } from "../../src/workout/guardrails/history";
import { TendonPlanSheet } from "../../src/components/workout/TendonPlanSheet";
import { parseWeGuardrail } from "../../src/workout/guardrails/actionJson";
import { guardrailRows } from "../../src/workout/guardrails/applyFix";
import type { Watched } from "../../src/workout/guardrails/index";
import { pastTimes } from "../../src/workout/guardrails/pastTimes";
import {
  easedLoadText,
  exerciseLine,
  easeInstead,
  guardrailRowKinds,
  startCards,
  undoConfirm,
  undoLosses,
  workoutLines,
  type UndoLoss,
} from "../../src/workout/guardrails/startCards";
import { easierSteps } from "../../src/workout/guardrails/easeSpot";
import { RpePicker } from "../../src/components/workout/RpePicker";
import { RpeAimSheet } from "../../src/components/workout/RpeAimSheet";
import { isMediaMuted } from "../../modules/workout-notification";
import { ExerciseInfoSheet } from "../../src/components/workout/ExerciseInfoSheet";
import { ExerciseProgressSheet } from "../../src/components/progress/ExerciseProgressSheet";
import { nextRowKg, openRows, rowsAtKg } from "../../src/workout/menuLoad";
import {
  asProgress,
  openDrafts,
  publishToday,
  type TodaySets,
} from "../../src/workout/progress/todayEstimate";
import { cachedProgressSets } from "../../src/db/historyCache";
import * as Haptics from "expo-haptics";
import { livePr, livePrText } from "../../src/workout/progress/livePr";
import type { PrKind } from "../../src/workout/progress/records";
import type { ProgressSet } from "../../src/workout/progress/types";
import { SLIM_BAR_HEIGHT, SlimBar, WorkoutHero } from "../../src/components/workout/WorkoutHero";
import { createEquipment, loadEquipment } from "../../src/db/equipment";
import {
  createExercise,
  loadExercises,
  setExerciseStep,
  setExerciseWarmupStep,
  setExerciseWarmups,
} from "../../src/db/exercises";
import { exerciseInfo } from "../../src/db/exerciseInfo";
import { isTendonHeavy, libraryLoadStep, switchSecondsOf } from "../../src/db/seed/library";
import { usesBar } from "../../src/workout/plates";
import { loadStepFor, timeStepFor } from "../../src/workout/loadCard";
import type {
  ExerciseKind,
  LoadStyle,
  Section,
  SelectEquipment,
  SelectExercise,
} from "../../src/db/types";
import { deleteIfEmpty, deleteWorkout } from "../../src/db/workouts";
import {
  addSessionExercise,
  confirmSet,
  deleteSet,
  setSetRest,
  loadHistory,
  loadSession,
  setSkippedSetReason,
  setWarmupPlan,
  skipSet,
  removeSessionExercise,
  SessionDetail,
  SessionExercise,
  changeSessionExercise,
  swapSessionExercise,
  skipSessionExercise,
  addRoutineWarmup,
  addSessionWarmup,
  restoreSession,
  SessionSnapshot,
  snapshotSession,
  updateSessionExerciseNote,
  updateSet,
  toDraft,
  updateSetNote,
  updateWorkout,
  updateWorkoutBodyweight,
  addRewarmDrills,
  endWorkout,
  pauseWorkout,
  setSessionExerciseLoad,
  setSessionExerciseRest,
  setSessionExerciseTarget,
  saveSessionLayout,
  routineHasExercise,
  setSessionExerciseSets,
  setSessionPlannedDraft,
  setSessionPlannedRows,
  setSessionPlannedSettings,
  restoreSessionPlannedRows,
  resumeWorkout,
  setBumpUndone,
  replaceSessionDrill,
  setSetReserve,
} from "../../src/db/workoutSession";
import { useEvent } from "../../src/hooks/EventContext";
import { formatSet } from "../../src/workout/formatSet";
import {
  nextLine,
  nextSetTarget,
  planGhostRows,
  warmupTarget,
  workRowOf,
} from "../../src/workout/nextTarget";
import { fillRows, setsLabel } from "../../src/workout/fillSets";
import { draftWithLoad, pickLastEntry } from "../../src/workout/ghostValues";
import { heldReason, stepSuggestion, type BumpKind } from "../../src/workout/progression";
import {
  applyAddedWeight,
  applyHarderStep,
  routineRowFor,
  stepNotYet,
} from "../../src/db/stepSuggestions";
import { loadRoutineGroups } from "../../src/db/exerciseGroups";
import { groupRuns } from "../../src/workout/groupRuns";
import { stepReason, stepTarget } from "../../src/workout/stepText";
import { startRowsFor } from "../../src/workout/startRows";
import {
  versionExample,
  versionRows,
  versionStep,
  VERSIONS,
  workoutVersion,
  type WorkoutVersion,
} from "../../src/workout/lightVersion";
import { setWorkoutVersion } from "../../src/db/lightVersion";
import { saveUnwell } from "../../src/db/bodyLog";
import { mergeOffers } from "../../src/workout/unwellOffer";
import { useUnwellOffer } from "../../src/components/workout/useUnwellOffer";
import { useSkipHint } from "../../src/components/workout/useSkipHint";
import { hintRow } from "../../src/workout/skipHint";
import {
  LightVersionOffer,
  type LightOption,
} from "../../src/components/workout/LightVersionOffer";
import { SlidingTabs } from "../../src/components/ui/SlidingTabs";
import { drillSeconds, rowKind, toTimedTarget, untimedHistory } from "../../src/workout/timedRows";
import { asksReserve, heldSeconds } from "../../src/workout/reserve";
import { HINTS } from "../../src/workout/hints";
import { isHintSeen, markHintSeen, useHintSeen } from "../../src/settings/hintsSeen";
import { TutorialDot } from "../../src/components/ui/TutorialDot";
import { useHint } from "../../src/components/hints/useHint";
import { useHintScroll } from "../../src/components/hints/hintScroll";
import { SLIDE_IN_MS } from "../../src/components/hints/useAfter";
import { HintMark } from "../../src/components/hints/CoachMark";
import { shiftedRows, shiftedSeconds } from "../../src/workout/timedStep";
import { setTimedSeconds } from "../../src/db/warmupTimer";
import { discardCopy } from "../../src/workout/discardCopy";
import { SECTION_LABEL, SECTIONS } from "../../src/workout/labels";
import { SECTION_COLOR } from "../../src/components/workout/SectionTimesCard";
import { FoldedSection } from "../../src/components/workout/FoldedSection";
import { doneSections, sectionSummary } from "../../src/workout/sectionFold";
import { samePattern } from "../../src/workout/exerciseSuggestions";
import { laddersFor } from "../../src/workout/progressions";
import {
  applyPlannedDrafts,
  parsePlannedDrafts,
  plannedSettingsAt,
} from "../../src/workout/plannedDrafts";
import { isPaused } from "../../src/workout/pause";
import { WelcomeBackSheet } from "../../src/components/workout/WelcomeBackSheet";
import { rewarmSpotDrills, undoAction } from "../../src/db/guardrails";
import {
  LONG_PAUSE_MS,
  leftToDo,
  rewarmDrills,
  rewarmPick,
  type RewarmSize,
} from "../../src/workout/rewarm";
import { drillTarget } from "../../src/components/warmups/ReadyWarmupSheet";
import { isMobilityPreset } from "../../src/workout/mobilityRoutines";
import { showReadiness } from "../../src/workout/readiness";
import { dismissReadiness, isReadinessDismissed } from "../../src/settings/readinessDismissed";
import { afterConfirm, manualRest, restForSet } from "../../src/workout/restTimer";
import {
  LAST_WARMUP_REST_SEC,
  WARMUP_REST_SEC,
  editWarmupPlan,
  parseWarmupPlan,
  onStep,
  stepWarmupSets,
  warmupBox,
  warmupStep,
  warmupSteps,
  warmupSets,
  type StepChoice,
  type WarmupBox,
  type WarmupInput,
} from "../../src/workout/warmup";
import {
  clearRestTimer,
  getStoredRestTimer,
  startRestTimer,
  subscribeRestTimer,
  takeLastRest,
} from "../../src/workout/restTimerStore";
import {
  canWarmupAt,
  CardState,
  cardState,
  exerciseRows,
  lastLoggedCard,
  nextSetAt,
  nextUp,
  nextUpText,
  workoutProgress,
} from "../../src/workout/sessionFlow";
import {
  elapsedSec,
  isActivity,
  loggedSeconds,
  pauseClock,
  resumeClock,
  startClock,
  type ActivityClock,
} from "../../src/workout/activityClock";
import { runDraft } from "../../src/workout/run";
import {
  cardAbove,
  joinCardAbove,
  moveCard,
  moveToSection,
  sortLayout,
  takeOutOfSuperset,
  ungroup,
} from "../../src/workout/templateLayout";
import {
  isStyleTag,
  parseSetTags,
  serializeSetTags,
  tagsOnConfirm,
} from "../../src/workout/setTags";
import { lastWorkSets } from "../../src/workout/vsLast";
import { spotLabel } from "../../src/workout/guardrails/pain";
import { exerciseRegions, regionOf } from "../../src/workout/guardrails/regions";
import type { Fix, Warning } from "../../src/workout/guardrails/types";
import type { HistoryEntry, SetDraft } from "../../src/workout/types";
import { sameData } from "../../src/workout/sameData";

/**
 * The set editor's target: a logged set (`setId`), a planned row not logged yet (`ghostIndex`;
 * Save keeps the change without logging it), or neither for a new set that Save logs.
 */
type Editing = {
  we: SessionExercise;
  setId?: string;
  ghostIndex?: number;
  /** A warm-up set still to do, by its place in the warm-up box: Save changes today's plan */
  warmupIndex?: number;
  /** That warm-up's easier ladder step (Tuck FL before Advanced Tuck FL): edited in its units */
  step?: StepChoice;
  draft: SetDraft | null;
};

const FALLBACK_COLOR = "#0A84FF";

/**
 * A guardrail fix with noBump not undone, or a lighter version: no bump, and no step suggestion
 * either (spec 22 §Blocks)
 */
const bumpBlocked = (s: { g: ReturnType<typeof parseWeGuardrail> }) =>
  (!!s.g && !s.g.undone && s.g.noBump) || !!s.g?.version;

/** The toast after switching version */
const versionToast = (v: WorkoutVersion) =>
  v === "full" ? "Full plan back" : `${v === "lighter" ? "Lighter" : "Minimum"} version on`;

/** Consecutive members of one superset in one section share a card. */
const toCards = (sorted: SessionExercise[]) => {
  const cards: SessionExercise[][] = [];
  for (const we of sorted) {
    const prev = cards.at(-1);
    if (
      prev &&
      we.supersetGroup &&
      prev[0].supersetGroup === we.supersetGroup &&
      prev[0].section === we.section
    )
      prev.push(we);
    else cards.push([we]);
  }
  return cards;
};

/**
 * A section's header in its colour: a dot, the label and a hairline to the edge (as in the
 * preset editor). An opened done section folds again from it.
 */
const SectionHeader = ({ section, onFold }: { section: Section; onFold?: () => void }) => {
  const color = SECTION_COLOR[section];
  const inner = (
    <>
      <View className="w-[7px] h-[7px] rounded-full" style={{ backgroundColor: color }} />
      <P
        className="text-[13px] uppercase tracking-wider"
        fontFamily="Rubik-SemiBold"
        style={{ color }}
      >
        {SECTION_LABEL[section]}
      </P>
      <View className="flex-1 h-px opacity-30" style={{ backgroundColor: color }} />
    </>
  );
  return onFold ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Fold ${SECTION_LABEL[section]}`}
      onPress={onFold}
      hitSlop={8}
      className="flex-row items-center flex-1 gap-2"
    >
      {inner}
    </Pressable>
  ) : (
    <View className="flex-row items-center flex-1 gap-2">{inner}</View>
  );
};

/** A long pause the focus effect just closed: the screen shows the welcome-back sheet for it */
type ComeBack = { ms: number; at: number };

/** The session's exercise ids, sorted and joined: history loads once per set of them */
const exerciseIdsKey = (exercises: SessionExercise[]) =>
  [...new Set(exercises.map(e => e.exerciseId))].sort().join(",");

/**
 * What the screen loads with the session on its first open, so the cards' first draw already has
 * last time's sets and the bands (no rows changing a moment later, no redraw of every card)
 */
type Preload = {
  workoutId: string;
  exerciseIds: string;
  history: Map<string, HistoryEntry[]>;
  bands: SelectEquipment[];
  exercises: SelectExercise[];
};

const preloadFor = async (session: SessionDetail): Promise<Preload> => {
  const exerciseIds = exerciseIdsKey(session.exercises);
  const [history, bands, exercises] = await Promise.all([
    loadHistory(exerciseIds ? exerciseIds.split(",") : [], session.workout.id),
    loadEquipment(),
    loadExercises(),
  ]);
  return { workoutId: session.workout.id, exerciseIds, history, bands, exercises };
};

/** Each card's last time: the entry its ghosts come from, its work sets and its rests */
const lastTimeOf = (
  history: Map<string, HistoryEntry[]>,
  exercises: SessionExercise[],
  presetId: number | null
) => {
  const last = exercises.map(
    we => [we.id, pickLastEntry(history.get(we.exerciseId) ?? [], presetId)] as const
  );
  return {
    // Ghosts follow last time's work sets, each with its style tags; warm-ups get their own rows
    // when logged
    lastByWe: new Map(last.map(([id, e]) => [id, lastWorkSets(e)])),
    lastRestsByWe: new Map(last.map(([id, e]) => [id, e?.rests ?? []])),
    lastEntryByWe: new Map(last),
  };
};

/** Every card handler's name: the type makes sure none is missing */
const CARD_HANDLER_KEYS = Object.keys({
  onActivityEnd: true,
  onActivityPause: true,
  onActivityResume: true,
  onActivityStart: true,
  onAddRound: true,
  onAddSet: true,
  onAddWarmups: true,
  onAskReserve: true,
  onConfirmGhost: true,
  onConfirmWarmup: true,
  onDeleteSet: true,
  onEditRest: true,
  onEditWarmup: true,
  onInfo: true,
  onKeepTarget: true,
  onLocked: true,
  onMenu: true,
  onNote: true,
  onNotePlanned: true,
  onOpenRow: true,
  onPlanChip: true,
  onPlanLater: true,
  onPlanUse: true,
  onProgress: true,
  onRemoveRound: true,
  onRemoveSet: true,
  onReserve: true,
  onSettings: true,
  onShiftSeconds: true,
  onSkipSet: true,
  onStepNotYet: true,
  onUndoBump: true,
  onUndoGuardrail: true,
  onUndoSet: true,
  onUndoTarget: true,
  onUseStep: true,
  onUseTarget: true,
  onWarmupMenu: true,
  onWarmupSkip: true,
  onWarmupStep: true,
} satisfies Record<keyof CardHandlers, true>) as (keyof CardHandlers)[];

/** Keeps the old value when the new one holds the same data, so what depends on it stays put */
const keepIfSame =
  <T,>(next: T) =>
  (prev: T) =>
    sameData(prev, next) ? prev : next;

const Loaded = ({
  detail,
  reload,
  comeBack,
  onComeBackSeen,
  initial,
}: {
  detail: SessionDetail;
  reload: () => Promise<void>;
  comeBack: ComeBack | null;
  onComeBackSeen: () => void;
  /** Loaded with the session, for this workout and its exercises; null when it isn't */
  initial: Preload | null;
}) => {
  const { presets, reloadWorkoutStatus } = useEvent();
  const insets = useSafeAreaInsets();
  const { workout } = detail;
  const preset = presets.find(p => p.id === workout.presetId);
  // A mobility routine plays straight into the timer: no warm-up, readiness or start cards
  const mobility = isMobilityPreset(preset);
  const title = preset?.title ?? "Workout";
  const color = preset?.color ?? FALLBACK_COLOR;
  const editable = workout.status !== "cancelled";
  const isActive = workout.status === "active";
  const paused = isActive && isPaused(workout);
  // Active tendon plans: their exercises plan at the plan's kg with no bump or step suggestion.
  // While the workout is on, also the plans that reached their target since it started
  const {
    plans,
    dismissals,
    pain,
    reached: reachedSaved,
    reload: reloadPlans,
  } = useLoadPlans(isActive ? new Date(workout.startedAt).toISOString() : undefined);
  /**
   * Tendon plan banners this workout put away, by exercise id: hidden by Not yet / Not now, and
   * the targets reached here (their card says so, and keeps the reached kg, for the rest of it)
   */
  const [planSeen, setPlanSeen] = useState(() => ({
    workoutId: workout.id,
    hidden: new Set<string>(),
    reached: new Map<string, number>(),
    stepped: new Map<string, PlanStepHere>(),
    testing: new Map<string, number>(),
  }));
  const planHere = useMemo(
    () =>
      planSeen.workoutId === workout.id
        ? planSeen
        : {
            workoutId: workout.id,
            hidden: new Set<string>(),
            reached: new Map<string, number>(),
            stepped: new Map<string, PlanStepHere>(),
            testing: new Map<string, number>(),
          },
    [planSeen, workout.id]
  );
  /**
   * The targets reached in this workout, by exercise id: the saved ones (archived as reached since
   * it started, so a remount keeps them) and the ones reached just now, before the plans reload
   */
  const planReached = useMemo(
    () => new Map([...reachedSaved, ...planHere.reached]),
    [reachedSaved, planHere.reached]
  );
  // A Use on its way: a second tap doesn't step the plan again
  const planStepping = useRef(false);
  /** The work set index Test now planned as this card's max test, while that set is still open */
  const maxTestPending = (we: SessionExercise) => {
    const index = planHere.testing.get(we.exerciseId);
    return index != null && we.sets.filter(s => !s.warmup).length <= index ? index : null;
  };
  const hidePlanBanner = (exerciseId: string) =>
    setPlanSeen({ ...planHere, hidden: new Set(planHere.hidden).add(exerciseId) });
  // The exercise the tendon plan setup sheet is open for
  const [planSheetFor, setPlanSheetFor] = useState<SessionExercise | null>(null);

  // The preload, when it was made for this workout and these exercises
  const [preloaded] = useState(() =>
    initial &&
    initial.workoutId === workout.id &&
    initial.exerciseIds === exerciseIdsKey(detail.exercises)
      ? initial
      : null
  );
  const [firstLast] = useState(() =>
    preloaded ? lastTimeOf(preloaded.history, detail.exercises, workout.presetId) : null
  );
  const [lastByWe, setLastByWe] = useState<Map<string, SetDraft[]>>(
    () => firstLast?.lastByWe ?? new Map()
  );
  // The entry ghosts come from, for the progression bump's trigger (targets and every set)
  const [lastEntryByWe, setLastEntryByWe] = useState<Map<string, HistoryEntry | null>>(
    () => firstLast?.lastEntryByWe ?? new Map()
  );
  /** Last time's sets have loaded, so each card's rows are final (the warm-up timer waits for it) */
  const [historyReady, setHistoryReady] = useState(preloaded != null);
  // Last time's rest before each work set, to colour today's rest against
  const [lastRestsByWe, setLastRestsByWe] = useState<Map<string, (number | null)[]>>(
    () => firstLast?.lastRestsByWe ?? new Map()
  );
  // Each exercise's history, newest first, for the progression suggestion (spec 22)
  const [historyByEx, setHistoryByEx] = useState<Map<string, HistoryEntry[]>>(
    () => preloaded?.history ?? new Map()
  );
  // The cards a suggestion may show on, with their routine row's stepSeenAt (Not yet's mark): per
  // exercise and section only the first card, and only when the routine has that row, since Use
  // and Not yet write to it (stepSuggestions.ts)
  const [seenByWe, setSeenByWe] = useState<Map<string, string | null>>(new Map());
  // Use on a suggestion with several ladders: which step
  const [stepMenuFor, setStepMenuFor] = useState<SessionExercise | null>(null);
  const [bands, setBands] = useState<SelectEquipment[]>(() => preloaded?.bands ?? []);
  const [exercises, setExercises] = useState<SelectExercise[]>(() => preloaded?.exercises ?? []);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [addingBands, setAddingBands] = useState(false);
  const [picking, setPicking] = useState(false);
  /** The section the picker adds to: the + Exercise row's own section */
  const pickSection = useRef<Section>("main");
  // How many sets each exercise added from the picker plans; kept for the visit
  const [setsEach, setSetsEach] = useState(3);
  // "Swap exercise": the card some sets are swapped on, and the exercise picked for them
  const [swapping, setSwapping] = useState<{
    we: SessionExercise;
    picked: SelectExercise | null;
  } | null>(null);
  // Closes the picker's open info or filter panel; set by the picker
  const pickerBack = useRef<(() => boolean) | null>(null);
  // One for the add and swap sheets: only one form is mounted at a time
  const formBack = useRef<(() => boolean) | null>(null);
  // Opened with ?results=1 (the calendar's "See results"): the finish page is up from the start
  const { results, log } = useLocalSearchParams<{ results?: string; log?: string }>();
  const canReopenResults = workout.status === "finished" && workout.source === "app";
  // The finish page: "ended" right after finishing (with confetti), "reopened" when seen again
  const [finishing, setFinishing] = useState<"ended" | "reopened" | null>(() =>
    results === "1" && canReopenResults ? "reopened" : null
  );
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  /** Ends the workout and shows how it went: from the End sheet and the stop-training sheet */
  const endNow = async () => {
    try {
      endWorkout(detail);
    } catch (e) {
      // The transaction rolled back, so the workout still runs; say why
      Alert.alert("Couldn't end the workout", e instanceof Error ? e.message : String(e));
      return;
    }
    // Ended: the clock stops. Clear the rest without waiting, since cancelling its
    // notification can hang, then show how it went over the finished workout.
    clearRestTimer();
    reloadWorkoutStatus();
    await reload();
    setFinishing("ended");
  };
  /**
   * Pain of 7 or more logged during the workout opens the stop-training sheet. Pain already there
   * when the screen opens was answered before, so only a newly logged one opens it.
   */
  const [stopPain, setStopPain] = useState<PainEntry | null>(null);
  const seenSevere = useRef<Set<string> | null>(null);
  useEffect(() => {
    const found = severePain(detail.exercises);
    const seen = seenSevere.current;
    seenSevere.current = new Set([...(seen ?? []), ...found.map(f => f.key)]);
    if (!seen || !isActive) return;
    const fresh = found.filter(f => !seen.has(f.key));
    if (fresh.length)
      setStopPain(fresh.reduce((a, b) => (b.entry.score > a.entry.score ? b : a)).entry);
  }, [detail, isActive]);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<SessionExercise | null>(null);
  // "What to aim for", from the finished workout's "How hard was it?"
  const [aimOpen, setAimOpen] = useState(false);
  // The tutorial dot after "How hard was it?", until the title is first tapped, here or on the
  // finish page
  const aimSeen = useHintSeen("rpeAim");
  // A logged set whose rest is being changed by hand
  const [restEdit, setRestEdit] = useState<{
    id: string;
    number: number;
    restSec: number | null;
  } | null>(null);
  // A superset rests after its last member, which keeps the group's rest
  const restTarget =
    menuFor?.supersetGroup != null
      ? (detail.exercises
          .filter(e => e.supersetGroup === menuFor.supersetGroup && e.section === menuFor.section)
          .sort((a, b) => a.position - b.position)
          .at(-1) ?? menuFor)
      : menuFor;
  const [restInRoutine, setRestInRoutine] = useState(false);
  useEffect(() => {
    setRestInRoutine(false);
    if (!restTarget || workout.presetId == null) return;
    let live = true;
    routineHasExercise(workout.presetId, restTarget.exerciseId, restTarget.section).then(
      has => live && setRestInRoutine(has)
    );
    return () => {
      live = false;
    };
  }, [restTarget?.exerciseId, restTarget?.section, workout.presetId]);
  // Whether the routine has the exercise whose menu is open, to offer saving a goal there too
  const [goalInRoutine, setGoalInRoutine] = useState(false);
  useEffect(() => {
    setGoalInRoutine(false);
    if (!menuFor || workout.presetId == null) return;
    let live = true;
    routineHasExercise(workout.presetId, menuFor.exerciseId, menuFor.section).then(
      has => live && setGoalInRoutine(has)
    );
    return () => {
      live = false;
    };
  }, [menuFor?.exerciseId, menuFor?.section, workout.presetId]);
  const [weighing, setWeighing] = useState(false);
  /** The exercise whose info page is open (its name was tapped) */
  const [infoFor, setInfoFor] = useState<SelectExercise | null>(null);
  /**
   * The workout_exercise whose progress sheet is open (its chart button was tapped). An id, so
   * the sheet's Today row follows the sets logged while it's open
   */
  const [progressFor, setProgressFor] = useState<string | null>(null);
  /** Exercise ids with an earlier logged session; only those get the chart button */
  const [progressIds, setProgressIds] = useState<ReadonlySet<string>>(new Set());
  const [notingSetId, setNotingSetId] = useState<string | null>(null);
  /** The set just swiped away, while "Why skip this set?" is open */
  const [skipWhy, setSkipWhy] = useState<string | null>(null);
  // The card whose warm-up box ⋯ is open
  const [warmupMenu, setWarmupMenu] = useState<SessionExercise | null>(null);
  const [warmupStepFor, setWarmupStepFor] = useState<SessionExercise | null>(null);
  const [addWarmupFor, setAddWarmupFor] = useState<SessionExercise | null>(null);
  // The last planned row's tags and note, picked before ✓
  const [notingPlanned, setNotingPlanned] = useState<{
    we: SessionExercise;
    index: number;
    draft: SetDraft;
  } | null>(null);
  // A finished workout asks once per visit before its first change; one just made by "Log
  // workout" (?log=1) is there to be filled in, so it doesn't ask
  const [unlocked, setUnlocked] = useState(() => log === "1");
  // The change waiting on "This workout is finished": run once the user says Change
  const [askChange, setAskChange] = useState<(() => void) | null>(null);
  // "Skip the warm-up?" for a locked exercise: its spot warm-up and why it is locked
  const [askSkip, setAskSkip] = useState<{ actionId: string; body: string } | null>(null);
  // Cards the user opened or closed by hand, against their default (done/skipped = collapsed)
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  /** The set whose reps-in-reserve chips are open: the last one ticked that asks (spec 33) */
  const [askingSetId, setAskingSetId] = useState<string | null>(null);
  /** Cards that turned done during this visit: they stay open until a set in another card is ticked */
  const [heldOpen, setHeldOpen] = useState<Set<string>>(new Set());
  /** The exercise of the last set ticked by hand: only a card finished that way is held open */
  const tickedWe = useRef<string | null>(null);
  // Done sections fold into one row; these were opened by hand (tapping the header folds them again)
  const [openedSections, setOpenedSections] = useState<Set<Section>>(new Set());
  const [celebrating, setCelebrating] = useState<Set<string>>(new Set());
  // Finished history, for a new best logged in this workout (livePr); null until loaded
  const [prHistory, setPrHistory] = useState<ProgressSet[] | null>(null);
  // Sets that set a new best in this visit, by set id: their numbers turn gold
  const [prSets, setPrSets] = useState<Map<string, PrKind>>(new Map());
  const [pinned, setPinned] = useState(false);
  const [heroHeight, setHeroHeight] = useState(0);
  // × on the readiness card is remembered per workout; the ⋯ menu opens it again to change the answer
  const [readinessDismissed, setReadinessDismissed] = useState(() =>
    isReadinessDismissed(workout.id)
  );
  const [readinessReopened, setReadinessReopened] = useState(false);
  // A quick cheer from the top for each set or exercise added; the new row glows meanwhile
  const [toast, setToast] = useState<Toast | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const cheers = useRef(0);
  const exerciseCheers = useRef(0);
  const toastId = useRef(0);
  const warnedMuted = useRef(false);
  // One cheer at a time: while one is up, adding more doesn't stack another (an Undo toast, with
  // its button, still gives way to it)
  const cheer = (detail: string) => {
    setToast(t =>
      t && !t.action ? t : { id: toastId.current++, ...cheerAt(cheers.current++, CHEERS), detail }
    );
  };
  // Names added while the picker is open: one toast for them all once it closes
  const addedNames = useRef<string[]>([]);
  // The create form in the add or swap sheet: the typed search text is its starting name
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const [swapCreatingName, setSwapCreatingName] = useState<string | null>(null);
  const closePicker = () => {
    setPicking(false);
    const summary = addedToast(addedNames.current, setsEach);
    addedNames.current = [];
    if (!summary) return;
    const cheer = cheerAt(exerciseCheers.current++, NEW_EXERCISE_CHEERS);
    setToast(t =>
      t && !t.action
        ? t
        : {
            id: toastId.current++,
            ...(summary.names != null
              ? { ...cheer, detail: summary.names }
              : { icon: cheer.icon, ...summary.count }),
          }
    );
  };
  // The workout as it was when the ••• menu opened: Undo puts it back for a while after a change
  const menuSnapshot = useRef<SessionSnapshot | null>(null);
  const moved = useRef(false);
  const offerUndo = (
    title: string,
    name: string,
    detail = "Tap Undo to put it back",
    /** Undoes what the session snapshot doesn't hold, before it is restored */
    alsoUndo?: () => void
  ) => {
    const snapshot = menuSnapshot.current;
    menuSnapshot.current = null;
    if (!snapshot) return;
    setToast({
      id: toastId.current++,
      title,
      detail,
      ms: UNDO_MS,
      action: {
        label: "Undo",
        onPress: () => {
          alsoUndo?.();
          restoreSession(snapshot);
          reload();
          setToast({ id: toastId.current++, title: "Undone", detail: `${name} is back as it was` });
        },
      },
    });
  };

  const exerciseIds = useMemo(() => exerciseIdsKey(detail.exercises), [detail.exercises]);
  // The history the state holds: the preload's, until the exercises or the workout change
  const historyFor = useRef(
    preloaded ? `${preloaded.exerciseIds}|${preloaded.workoutId}|${workout.presetId}` : null
  );
  useEffect(() => {
    const key = `${exerciseIds}|${workout.id}|${workout.presetId}`;
    if (historyFor.current === key) return;
    historyFor.current = key;
    loadHistory(exerciseIds ? exerciseIds.split(",") : [], workout.id).then(history => {
      const last = lastTimeOf(history, detail.exercises, workout.presetId);
      setLastByWe(last.lastByWe);
      setLastRestsByWe(last.lastRestsByWe);
      setLastEntryByWe(last.lastEntryByWe);
      setHistoryByEx(history);
      setHistoryReady(true);
    });
    // History only changes with the set of exercises, not with each confirmed set
  }, [exerciseIds, workout.id, workout.presetId]);
  useEffect(() => {
    let live = true;
    // The Progress tab's cached history, so the sheet has data for every button that shows. It
    // holds finished workouts only; this one is left out too, so a finished workout opened again
    // shows no button for an exercise first done in it
    cachedProgressSets().then(sets => {
      if (!live) return;
      const others = sets.filter(s => s.workoutId !== workout.id);
      setProgressIds(new Set(others.map(s => s.exerciseId)));
      setPrHistory(others);
    });
    return () => {
      live = false;
    };
  }, [exerciseIds, workout.id]);
  const cardKeys = useMemo(
    () => detail.exercises.map(we => `${we.id}:${we.exerciseId}:${we.section}`).join(","),
    [detail.exercises]
  );
  useEffect(() => {
    const presetId = workout.presetId;
    if (presetId == null) return setSeenByWe(new Map());
    const out = new Map<string, string | null>();
    const taken = new Set<string>();
    for (const we of [...detail.exercises].sort((a, b) => a.position - b.position)) {
      const key = `${we.section}:${we.exerciseId}`;
      if (taken.has(key)) continue;
      taken.add(key);
      const row = routineRowFor({ presetId, exerciseId: we.exerciseId, section: we.section });
      if (row) out.set(we.id, row.stepSeenAt);
    }
    setSeenByWe(out);
    // Once per set of cards (an added or moved card), not with each confirmed set
  }, [cardKeys, workout.presetId]);

  // Each card's exercise group (spec 20), from its routine row: workout rows don't keep it. A card
  // added today is in none, even when the routine's group has its exercise
  const groupByWe = useMemo(() => {
    const presetId = workout.presetId;
    const out = new Map<string, { id: string; name: string }>();
    if (presetId == null) return out;
    const names = loadRoutineGroups(presetId);
    if (names.size)
      for (const we of detail.exercises) {
        if (we.status === "added") continue;
        const row = routineRowFor({ presetId, exerciseId: we.exerciseId, section: we.section });
        const name = row?.groupId && names.get(row.groupId)?.name;
        if (name) out.set(we.id, { id: row.groupId!, name });
      }
    return out;
    // Once per set of cards, as above
  }, [cardKeys, workout.presetId]);

  // On focus: bands or exercises may have changed on another screen. The first focus has them
  // fresh from the preload
  const listsFresh = useRef(preloaded != null);
  useFocusEffect(
    useCallback(() => {
      if (listsFresh.current) {
        listsFresh.current = false;
        return;
      }
      // Unchanged lists keep their old arrays, so the cards don't all draw again
      loadEquipment().then(b => setBands(keepIfSame(b)));
      loadExercises().then(e => setExercises(keepIfSame(e)));
    }, [])
  );

  const activeBands = bands.filter(b => !b.archived);
  const bandNames = useMemo(() => new Map(bands.map(b => [b.id, b.name])), [bands]);
  const bandsById = useMemo(() => new Map(bands.map(b => [b.id, b])), [bands]);
  const bandInfos = useMemo(
    () =>
      bands
        .filter(b => !b.archived)
        .map(b => ({ id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength })),
    [bands]
  );
  const bandInfoById = useMemo(
    () =>
      new Map(
        bands.map(b => [
          b.id,
          { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength },
        ])
      ),
    [bands]
  );

  /**
   * Last time's sets to compare today's against (the trend colours, the finish page): a timed row
   * against its seconds sets, an untimed reps row without the timer's seconds-only sets
   */
  const lastToCompare = useMemo(
    () =>
      new Map(
        detail.exercises.map(we => {
          const raw = lastByWe.get(we.id) ?? [];
          return [
            we.id,
            we.timed
              ? raw.filter(s => s.segments.some(g => (g.seconds ?? 0) > 0))
              : untimedHistory(raw, we.exercise.kind),
          ] as const;
        })
      ),
    [detail.exercises, lastByWe]
  );

  /**
   * Each exercise's rows before and after the bump; the bump is null when it doesn't apply. While
   * the workout is on, a tendon plan's exercise plans at the plan's kg with no bump; a finished
   * workout shows what it logged.
   */
  const startByWe = useMemo(
    () =>
      new Map(
        detail.exercises.map(we => {
          // Not the warm-up timer's seconds rows nor a warm-up card: the plan paces the work
          const planned = isActive && !we.timed && we.section !== "warmup";
          const startAt = (planLoadKg: number | null | undefined) =>
            startRowsFor(we, lastByWe.get(we.id) ?? [], lastEntryByWe.get(we.id) ?? null, {
              bands: bandInfos,
              bandsById: bandInfoById,
              planLoadKg,
            });
          const started = startAt(
            planned ? (plans.get(we.exerciseId)?.loadKg ?? planReached.get(we.exerciseId)) : null
          );
          const { last, bump, reason, held, loadStepKg } = started;
          // A step taken here: the sets logged before it keep the old kg as their target
          const step = planned ? planHere.stepped.get(we.exerciseId) : undefined;
          const rows = step
            ? [...startAt(step.fromKg).rows.slice(0, step.done), ...started.rows.slice(step.done)]
            : started.rows;
          // A guardrail fix has the last word: its load % on the rows, and no bump (spec 2.2)
          const g = parseWeGuardrail(we.guardrail);
          const external = we.exercise.loadStyle === "external";
          return [
            we.id,
            {
              // A lighter version of the workout lowers what is left on top (workout/lightVersion)
              rows: versionRows(
                guardrailRows(rows, g, loadStepKg, bandInfoById, external),
                g?.version?.kind,
                {
                  loadStepKg: versionStep(we.exercise.loadStepKg, libraryLoadStep(we.exerciseId)),
                  external,
                }
              ),
              plain: rows,
              bump,
              reason,
              held,
              g,
              lastCount: last.length,
            },
          ] as const;
        })
      ),
    [
      detail.exercises,
      lastByWe,
      lastEntryByWe,
      bandInfos,
      bandInfoById,
      isActive,
      plans,
      planReached,
      planHere.stepped,
    ]
  );
  /** Each exercise's bump while it applies: not undone, and only while the workout is on */
  const activeBumpByWe = useMemo(
    () =>
      new Map(
        detail.exercises.map(we => {
          const s = startByWe.get(we.id)!;
          // A finished or cancelled workout shows its rows as they started, with no bump line
          return [
            we.id,
            isActive && s.bump && !we.bumpUndone && !bumpBlocked(s) ? s.bump : null,
          ] as const;
        })
      ),
    [detail.exercises, startByWe, isActive]
  );
  /**
   * The progression suggestion per card (spec 22): while the workout is on, from past workouts
   * and today's sets so far (stepSuggestion); a timed row (the warm-up timer's seconds) never gets one, nor an exercise on a
   * tendon plan (the plan paces it)
   */
  const suggestionByWe = useMemo(
    () =>
      new Map(
        detail.exercises.flatMap(we => {
          if (!isActive || we.timed) return [];
          if (!seenByWe.has(we.id) || plans.has(we.exerciseId)) return [];
          if (planReached.has(we.exerciseId)) return [];
          const suggestion = stepSuggestion({
            exercise: we.exercise,
            all: exercises,
            history: historyByEx.get(we.exerciseId) ?? [],
            presetId: workout.presetId,
            loadStepKg: loadStepFor(we.exercise.loadStepKg, libraryLoadStep(we.exerciseId)),
            stepSeenAt: seenByWe.get(we.id) ?? null,
            blocked: bumpBlocked(startByWe.get(we.id)!),
            planned: {
              loadKg: we.targetLoadKg,
              setLoadsKg: we.targetSetLoadsKg,
              bands: we.targetBands,
            },
            today: {
              startedAt: new Date(workout.startedAt).toISOString(),
              sets: we.sets.filter(s => !s.skipped).map(toDraft),
              targetMax: we.targetMax,
              plannedSets: we.plannedSets,
              reserves: we.sets.filter(s => !s.skipped && !s.warmup).map(s => s.reserve ?? null),
            },
          });
          return suggestion ? [[we.id, suggestion] as const] : [];
        })
      ),
    [
      detail.exercises,
      exercises,
      historyByEx,
      seenByWe,
      startByWe,
      isActive,
      workout.presetId,
      workout.startedAt,
      plans,
      planReached,
    ]
  );
  const stepByWe = useMemo(
    () =>
      new Map(
        [...suggestionByWe].map(([id, s]) => {
          const kind = detail.exercises.find(we => we.id === id)!.exercise.kind;
          return [
            id,
            { target: stepTarget(s), reason: stepReason(kind, s.targetMax, s.once) },
          ] as const;
        })
      ),
    [suggestionByWe, detail.exercises]
  );
  // The finished sessions each of today's plans counts, while the workout is on
  const workoutPlans = useMemo(
    () =>
      isActive
        ? [...new Set(detail.exercises.map(we => we.exerciseId))].flatMap(id => plans.get(id) ?? [])
        : [],
    [detail.exercises, plans, isActive]
  );
  const planSessions = usePlanSessions(workoutPlans);
  /**
   * The tendon plan banner per card, while the workout is on: a plan's due or held step, a target
   * reached in this workout, or the offer to set a plan up (shown per offerShows)
   */
  const planBannerByWe = useMemo(() => {
    const result = new Map<string, PlanBanner>();
    if (!isActive) return result;
    const today = ymd(new Date());
    for (const we of detail.exercises) {
      if (we.timed || we.status === "skipped") continue;
      const reachedKg = planReached.get(we.exerciseId);
      if (reachedKg != null) {
        result.set(we.id, { kind: "reached", targetKg: reachedKg });
        continue;
      }
      if (planHere.hidden.has(we.exerciseId)) continue;
      // The max test Test now planned is still to do: the offer comes back after it
      const test = planHere.testing.get(we.exerciseId);
      if (test != null && we.sets.filter(s => !s.warmup).length <= test) continue;
      const regions = exercisePlanRegions(we.exercise);
      const plan = plans.get(we.exerciseId);
      if (plan) {
        const sessions = planSessions.get(we.exerciseId) ?? [];
        const banner = planBanner(plan, planStatus(plan, sessions, pain, regions, today), today);
        if (banner) result.set(we.id, banner);
        continue;
      }
      // Whether it shows yet waits for the next set (shownPlanBanners)
      const offer = offerFor({
        tendonHeavy: isTendonHeavy(we.exerciseId),
        regions,
        pain,
        hasPlan: false,
        dismissed: dismissals.get(we.exerciseId) ?? [],
        today,
      });
      if (offer) result.set(we.id, { kind: "offer", offer, work: tendonWork(we.exercise.name) });
    }
    return result;
  }, [detail.exercises, isActive, plans, planSessions, pain, dismissals, planHere, planReached]);
  // Exercises with an active tendon plan: their cards get the chip, while the workout is on
  const planIds = useMemo(
    () => (isActive ? new Set(plans.keys()) : new Set<string>()),
    [plans, isActive]
  );
  /**
   * Pain logged in this workout (a set's tags, a skip's spots) is what the banners and offers
   * read: when it changes, the plans and their pain reload
   */
  const painKey = useMemo(
    () =>
      JSON.stringify(
        detail.exercises.map(we => [we.skipPain, we.sets.map(s => [s.id, s.pain, s.skipPain])])
      ),
    [detail.exercises]
  );
  const painKeySeen = useRef(painKey);
  useEffect(() => {
    if (painKeySeen.current === painKey) return;
    painKeySeen.current = painKey;
    if (isActive) reloadPlans();
  }, [painKey, isActive, reloadPlans]);

  /** Use on the strip: today's card and the routine row move up (stepSuggestions.ts) */
  const takeStep = (we: SessionExercise, to?: SelectExercise) => {
    const s = suggestionByWe.get(we.id);
    if (!s || workout.presetId == null) return;
    const routine = { presetId: workout.presetId, exerciseId: we.exerciseId, section: we.section };
    if (s.kind === "step" && !to && s.steps.length > 1) return setStepMenuFor(we);
    guard(() => {
      if (s.kind === "weight") applyAddedWeight(routine, s.kg, we.id);
      else applyHarderStep(routine, (to ?? s.steps[0]).id, we.id);
      reload();
      setToast({
        id: toastId.current++,
        title:
          s.kind === "weight" ? `+${s.kg} kg from today` : `${(to ?? s.steps[0]).name} from today`,
        detail: "The routine plans it from now on too",
      });
    });
  };
  /** Spec 26: each exercise's settings and where its strip starts */
  const settingsByWe = useMemo(
    () =>
      new Map(
        detail.exercises.flatMap(we => {
          const settings = exerciseSettings(we.exercise);
          if (!settings.length) return [];
          // This workout's finished work sets of the exercise, on every card of it, oldest first
          const done = detail.exercises
            .filter(e => e.exerciseId === we.exerciseId)
            .flatMap(e => e.sets.filter(s => !s.warmup && !s.skipped))
            .sort((a, b) => a.completedAt.localeCompare(b.completedAt))
            .map(s => toDraft(s).settings);
          const last = (lastToCompare.get(we.id) ?? []).map(d => d.settings);
          return [[we.id, { settings, start: startSettings(settings, done, last) }] as const];
        })
      ),
    [detail.exercises, lastToCompare]
  );
  /**
   * The strip's values: the first unticked row's stored settings, else where it starts. The first
   * unticked row is row `ghostIndex` = the logged work sets, skipped ones included (sessionFlow).
   */
  const stripValues = (we: SessionExercise): SetSettings | null => {
    const strip = settingsByWe.get(we.id);
    if (!strip) return null;
    const from = we.sets.filter(s => !s.warmup).length;
    return plannedSettingsAt(we.plannedDrafts, from) ?? strip.start;
  };
  /** What each card's strip shows, so it matches what ✓ saves */
  const settingsByExercise = new Map(
    detail.exercises.flatMap(we => {
      const strip = settingsByWe.get(we.id);
      return strip
        ? [[we.id, { settings: strip.settings, values: stripValues(we)! }] as const]
        : [];
    })
  );
  const ghostsByExercise = useMemo(
    () =>
      new Map(
        detail.exercises.map(we => {
          const bump = activeBumpByWe.get(we.id);
          const base = bump ? bump.rows : startByWe.get(we.id)!.rows;
          // Rows changed in the set editor but not logged yet replace their ghosts; on a plan the
          // rest aim inside its range, so ✓ never logs last time's 7 below an 8–10 plan
          const rows = applyPlannedDrafts(
            planIds.has(we.exerciseId)
              ? planGhostRows(base, we.exercise.kind as ExerciseKind, we.targetMin, we.targetMax)
              : base,
            we.plannedDrafts,
            settingsByWe.get(we.id)?.start ?? null
          );
          // An activity logs one set when its clock ends, so the rest timer sees one row
          return [we.id, isActivity(we.exercise.kind, we.timed) ? rows.slice(0, 1) : rows];
        })
      ),
    [detail.exercises, startByWe, activeBumpByWe, settingsByWe, planIds]
  );

  /**
   * Each exercise's sets for the progress sheet and page: its logged work sets and, while the
   * workout runs, each open row as its ✓ would save it (today's estimate)
   */
  const todayByWe = useMemo(
    () =>
      new Map(
        detail.exercises.map(we => {
          const t: TodaySets = {
            workoutId: workout.id,
            startedAt: new Date(workout.startedAt).toISOString(),
            bodyweightKg: workout.bodyweightKg,
            logged: we.sets.filter(s => !s.warmup && !s.skipped).map(toDraft),
            open: isActive ? openDrafts(we, ghostsByExercise.get(we.id) ?? []) : [],
          };
          return [we.id, t] as const;
        })
      ),
    [
      detail.exercises,
      ghostsByExercise,
      isActive,
      workout.id,
      workout.startedAt,
      workout.bodyweightKg,
    ]
  );
  /**
   * A new best on ✓: once per exercise per workout, a gold toast, confetti and a buzz. Judged by
   * the records Progress uses (livePr), on each exercise's work sets logged so far; sets already
   * logged when the screen opens don't cheer again
   */
  const prSeen = useRef<Map<string, number> | null>(null);
  const prCheered = useRef(new Set<string>());
  useEffect(() => {
    const counts = new Map(
      detail.exercises.map(we => [we.id, todayByWe.get(we.id)!.logged.length])
    );
    const prev = prSeen.current;
    if (!prHistory) return;
    prSeen.current = counts;
    if (!prev || !isActive) return;
    for (const we of detail.exercises) {
      if ((counts.get(we.id) ?? 0) <= (prev.get(we.id) ?? 0)) continue;
      if (prCheered.current.has(we.exerciseId)) continue;
      const settings = exerciseSettings(we.exercise);
      const t = todayByWe.get(we.id)!;
      const e = livePr(prHistory, asProgress(t, we.exerciseId, t.logged), bandInfoById, settings);
      if (!e) continue;
      prCheered.current.add(we.exerciseId);
      const logged = we.sets.filter(s => !s.warmup && !s.skipped);
      const setId = logged[Number(e.setId.replace("today-", ""))]?.id;
      if (setId) setPrSets(m => new Map(m).set(setId, e.kind!));
      const text = livePrText(e, we.exercise.name, bandNames, settings, new Date());
      setToast({ id: toastId.current++, icon: "🏆", tone: "gold", ...text });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const card = toCards(sortLayout(detail.exercises)).find(c => c.some(m => m.id === we.id));
      if (card) setCelebrating(c => new Set([...c, card[0].id]));
    }
    // todayByWe follows the detail; the history loads once
  }, [todayByWe, prHistory]);

  /**
   * Milder pain (1–6) newly logged on a set asks "<Spot> hurt just now" (workout/easeOff): also
   * once the exercise has no sets left, for the exercises still to do that load the spot. Pain
   * already there when the screen opens was answered before. Pain of 7+ opens the stop sheet.
   */
  // Only an active workout shows start cards and fix lines: a finished one loads no history; the pain sheet
  // reads its exercises for easier steps
  const guardrails = useGuardrails({ enabled: isActive });
  const [easeOff, setEaseOff] = useState<EaseOff | null>(null);
  const seenMild = useRef<Set<string> | null>(null);
  useEffect(() => {
    const found = mildSetPain(detail.exercises);
    const seen = seenMild.current;
    seenMild.current = new Set([...(seen ?? []), ...found.map(f => f.key)]);
    if (!seen || !isActive) return;
    const fresh = found.filter(f => !seen.has(f.key));
    if (!fresh.length) return;
    const worst = fresh.reduce((a, b) => (b.entry.score > a.entry.score ? b : a));
    const items = detail.exercises.map(we => ({
      id: we.id,
      name: we.exercise.name,
      section: we.section,
      position: we.position,
      supersetGroup: we.supersetGroup,
      setsLeft: we.status === "skipped" ? 0 : todayByWe.get(we.id)!.open.length,
      restSec: we.restSec,
    }));
    const sore = detail.exercises.find(we => we.id === worst.weId);
    if (!sore) return;
    const lastReps =
      sore.sets.filter(s => !s.warmup && !s.skipped).at(-1)?.segments[0]?.reps ?? null;
    const loading = spotOthers(
      worst.entry,
      sore.id,
      detail.exercises.map(we => ({
        weId: we.id,
        exerciseId: we.exerciseId,
        name: we.exercise.name,
        section: we.section,
        status: we.status,
        regions: exerciseRegions(we.exercise),
        started: we.sets.some(s => !s.warmup && !s.skipped),
        setsLeft: we.status === "skipped" ? 0 : todayByWe.get(we.id)!.open.length,
      }))
    );
    const all = guardrails.data ? [...guardrails.data.input.exercises.values()] : [];
    const steps = easierSteps(
      loading.map(o => o.exerciseId),
      all
    );
    const others = loading.map(o => {
      const step = steps.get(o.exerciseId);
      const stepName = step && guardrails.data?.names.get(step);
      return {
        weId: o.weId,
        exerciseId: o.exerciseId,
        name: o.name,
        sets: o.setsLeft,
        easier: step && stepName ? { id: step, name: stepName } : null,
      };
    });
    setEaseOff(
      easeOffFor(
        worst,
        items,
        {
          open: openRows(sore, ghostsByExercise.get(sore.id) ?? []),
          lastReps,
          targetMin: sore.targetMin,
          targetMax: sore.targetMax,
          loadStepKg: sore.exercise.loadStepKg ?? libraryLoadStep(sore.exerciseId),
        },
        others
      )
    );
    // todayByWe follows the detail and the ghosts
  }, [todayByWe, isActive]);
  /**
   * "Ease off": the ticked rows, under one Undo. The others go easier as an ease back in of the
   * spot and are skipped with the spot kept, as a start card's pain fixes do.
   */
  const easeOffNow = (ease: EaseOff, choice: EaseChoice) =>
    guard(() => {
      setEaseOff(null);
      menuSnapshot.current = snapshotSession(workout.id);
      const picked = (v: string) =>
        ease.others.filter(o => choice.others[o.weId] === v).map(o => o.exerciseId);
      const skipped = new Set(
        ease.others.filter(o => choice.others[o.weId] === "skip").map(o => o.weId)
      );
      if (choice.rest && ease.rest)
        for (const h of ease.rest.holders) {
          const holder = !skipped.has(h.forWeId) && detail.exercises.find(e => e.id === h.holderId);
          if (holder) setSessionExerciseRest(holder, h.restSec, null);
        }
      if (choice.lighter && ease.lighter?.rows.length)
        setSessionPlannedRows(ease.weId, ease.lighter.rows);
      if (choice.move && ease.move) saveSessionLayout(ease.move.changes);
      const spot = fixSpotOf(ease.entry);
      const region = regionOf(spot);
      const label = spotLabel(ease.entry);
      const warning = (fix: Fix, key = `pain:${region}`): Warning => ({
        rule: "pain",
        key,
        severity: "amber",
        subject: label[0].toUpperCase() + label.slice(1),
        title: `${label[0].toUpperCase() + label.slice(1)} hurt just now`,
        reason: `Scored ${ease.entry.score} on ${ease.name}`,
        level: ease.entry.score,
        fix,
        spot,
        painFix: fix.kind === "skip" ? "skip" : "easeSpot",
      });
      const skipIds = picked("skip");
      const easyIds = picked("easier");
      // A skip is done once written, so the ease back in after it can take the spot's key. One
      // already running for the spot (an ease back in from the start card) keeps it: this one
      // takes a key of its own
      const apply = (fix: Fix) =>
        applyFixNow(workout.id, warning(fix)) ??
        applyFixNow(workout.id, warning(fix, `pain:${region}:${workout.id}:${fix.kind}`));
      const actionIds = [
        skipIds.length && apply({ kind: "skip", exerciseIds: skipIds, spot }),
        easyIds.length && apply({ kind: "easeSpot", exerciseIds: easyIds, spot, step: 1 }),
      ].filter((id): id is string => !!id);
      reloadGuardrails();
      offerUndo(`Eased off · ${ease.name}`, ease.name, undefined, () => {
        for (const id of actionIds) undoAction(id);
        guardrails.reload();
      });
    });

  // The full progress page is a route of its own: it reads today's sets from here, per exercise
  // (one done twice in a workout counts as one session), while the workout runs
  useEffect(() => {
    if (!isActive) return publishToday(null);
    const byExercise = new Map<string, TodaySets>();
    for (const we of detail.exercises) {
      const t = todayByWe.get(we.id)!;
      const had = byExercise.get(we.exerciseId);
      byExercise.set(
        we.exerciseId,
        had ? { ...had, logged: [...had.logged, ...t.logged], open: [...had.open, ...t.open] } : t
      );
    }
    publishToday(byExercise);
  }, [detail.exercises, todayByWe, isActive]);
  useEffect(() => () => publishToday(null), []);

  /**
   * Each section's rows as its Play timer plays them, top to bottom (see warmupTimer/queue), and
   * the steps: those not done yet, and all of them for "3 of 8"
   */
  const timerSections = useMemo(() => {
    const out: Partial<Record<Section, SectionSteps>> = {};
    for (const section of Object.keys(SECTION_LABEL) as Section[]) {
      const rows = detail.exercises
        .filter(we => we.section === section && we.status !== "skipped")
        .sort((a, b) => a.position - b.position)
        .map(we => ({
          id: we.id,
          exerciseId: we.exerciseId,
          perSide: we.exercise.perSide,
          switchSec: switchSecondsOf(we.exerciseId),
          // The card's own rows: max(plannedSets, last time's sets), at least 1
          rowCount: Math.max(1, ghostsByExercise.get(we.id)?.length ?? we.plannedSets),
          doneCount: we.sets.filter(s => !s.warmup).length,
          // A row not timed yet counts as it will be once Play converts it, so the button's
          // minutes and the first step are right before the reload
          seconds: we.timed
            ? rowSeconds(we.targetMin, we.targetMax)
            : toTimedTarget(we.exercise.kind, we.targetMin, we.targetMax, we.exercise.perSide)
                .targetMax,
        }));
      out[section] = {
        steps: buildSteps(rows),
        allSteps: buildSteps(rows.map(r => ({ ...r, doneCount: 0 }))),
        logged: detail.exercises
          .filter(we => rows.some(r => r.id === we.id))
          .reduce(
            (sum, we) =>
              sum +
              Math.min(
                rows.find(r => r.id === we.id)!.rowCount,
                we.sets.filter(x => !x.warmup && !x.skipped).length
              ),
            0
          ),
      };
    }
    return out;
  }, [detail.exercises, ghostsByExercise]);

  /** Per row, the bump's kind when the bump stepped that row up and it wasn't changed since */
  const bumpedByWe = useMemo(
    () =>
      new Map(
        detail.exercises.map(we => {
          const bump = activeBumpByWe.get(we.id);
          const planned = parsePlannedDrafts(we.plannedDrafts);
          const s = startByWe.get(we.id)!;
          // A guardrail's load % greens the cells it lowered, as the bump greens what it raised
          const eased =
            isActive && s.g && ((!s.g.undone && s.g.loadPct != null) || s.g.version)
              ? guardrailRowKinds(s.plain, s.rows)
              : null;
          return [
            we.id,
            s.rows.map((r, i): BumpKind | null => {
              // bumpRows hands back a row it leaves alone as is; a changed row replaces the bump's
              const edited = !!planned[i] && !planned[i]!.warmup;
              if (edited) return null;
              if (bump) return bump.rows[i] !== r ? bump.rowKinds[i] : null;
              return eased?.[i] ?? null;
            }),
          ];
        })
      ),
    [detail.exercises, startByWe, activeBumpByWe, isActive]
  );

  /** The bump line per workout_exercise, only while the bump applies */
  const bumpByWe = useMemo(
    () =>
      new Map(
        detail.exercises.flatMap(we =>
          activeBumpByWe.get(we.id) ? [[we.id, startByWe.get(we.id)!.reason!] as const] : []
        )
      ),
    [detail.exercises, startByWe, activeBumpByWe]
  );
  /**
   * The held line per workout_exercise (roadmap 35): last time reached the top, but a set with
   * nothing left held the bump back. Only while the workout is on, and not where a guardrail or
   * the light version blocks the bump anyway
   */
  const heldByWe = useMemo(
    () =>
      new Map(
        detail.exercises.flatMap(we => {
          const s = startByWe.get(we.id)!;
          return isActive && s.held != null && !bumpBlocked(s)
            ? [[we.id, heldReason(s.held)] as const]
            : [];
        })
      ),
    [detail.exercises, startByWe, isActive]
  );
  /** Full, Lighter or Minimum (workout/lightVersion), kept on the exercises */
  const version = useMemo(() => workoutVersion(detail.exercises), [detail.exercises]);
  const versionInput = useMemo(
    () =>
      detail.exercises.map(we => ({
        id: we.id,
        section: we.section,
        status: we.status,
        plannedSets: we.plannedSets,
        done: we.sets.filter(s => !s.warmup).length,
        lastCount: startByWe.get(we.id)?.lastCount ?? 0,
        guardrail: we.guardrail,
      })),
    [detail.exercises, startByWe]
  );
  // The latest rows, for an Undo tapped after a reload
  const versionInputRef = useRef(versionInput);
  versionInputRef.current = versionInput;
  /** The rows as drawn, for the offer's "3 × 80 kg → 2 × 55 kg" */
  const versionExercises = useMemo(
    () =>
      detail.exercises.map(we => ({
        name: we.exercise.name,
        section: we.section,
        status: we.status,
        rows: ghostsByExercise.get(we.id) ?? [],
        done: we.sets.filter(s => !s.warmup).length,
        loadStepKg: versionStep(we.exercise.loadStepKg, libraryLoadStep(we.exerciseId)),
        external: we.exercise.loadStyle === "external",
      })),
    [detail.exercises, ghostsByExercise]
  );
  /** The readiness answer that offers a light version (Wrecked or Tired), until one is picked */
  const [lightOffer, setLightOffer] = useState<number | null>(null);
  const unwell = useUnwellOffer(workout.id, isActive);
  // Unwell and a rough readiness answer share one offer
  const offerWords = useMemo(
    () =>
      mergeOffers(
        unwell.offer,
        lightOffer == null ? null : lightOffer <= 1 ? ["minimum", "lighter"] : ["lighter"]
      ),
    [unwell.offer, lightOffer]
  );
  const lightOptions = useMemo((): LightOption[] => {
    if (!offerWords) return [];
    return offerWords.offered.map(v => ({
      version: v,
      title: VERSIONS.find(o => o.value === v)!.label,
      rule: VERSIONS.find(o => o.value === v)!.rule,
      example: versionExample(versionExercises, v),
    }));
  }, [offerWords, versionExercises]);
  /** Switches the sets still to do to `next`; the toast's Undo puts the version before back */
  const switchVersion = (next: WorkoutVersion, title?: string) => {
    const before = version;
    if (next === before) return;
    const dropped = setWorkoutVersion(versionInputRef.current, next);
    reload();
    const n = Math.abs(dropped);
    const sets = `${n} ${n === 1 ? "set" : "sets"}`;
    setToast({
      id: toastId.current++,
      title: title ?? versionToast(next),
      detail: dropped >= 0 ? `${sets} dropped` : `${sets} back`,
      ms: UNDO_MS,
      action: {
        label: "Undo",
        onPress: () => {
          setWorkoutVersion(versionInputRef.current, before);
          reload();
          setToast({
            id: toastId.current++,
            title: "Undone",
            detail: before === "full" ? "The full plan is back" : `${versionToast(before)} again`,
          });
        },
      },
    });
  };
  // "Start lighter" on the planned-day notification opens the workout with ?version=lighter
  const { version: versionParam } = useLocalSearchParams<{ version?: string }>();
  useEffect(() => {
    if (!isActive || !historyReady) return;
    if (versionParam !== "lighter" && versionParam !== "minimum") return;
    router.setParams({ version: undefined });
    if (version === "full") switchVersion(versionParam, "Light version on");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionParam, isActive, historyReady]);

  // One tap per guardrail button: a second tap before the reload would apply or record twice
  const guardrailBusy = useRef(false);
  useEffect(() => {
    guardrailBusy.current = false;
  }, [guardrails.data]);
  const once = (run: () => void) => {
    if (guardrailBusy.current) return;
    guardrailBusy.current = true;
    try {
      run();
    } catch (e) {
      // A failed write brings no reload, so the buttons must not stay blocked
      guardrailBusy.current = false;
      throw e;
    }
  };
  const actionsById = useMemo(
    () => new Map((guardrails.data?.actions ?? []).map(a => [a.id, a])),
    [guardrails.data]
  );
  /** A guardrail fix's green line per workout_exercise, only while the workout is on (spec 1.4) */
  const guardLineByWe = useMemo(
    () =>
      new Map(
        detail.exercises.flatMap(we => {
          const s = startByWe.get(we.id)!;
          const load =
            s.g?.loadPct != null ? easedLoadText(s.rows, we.exercise.loadStyle as LoadStyle) : null;
          const line = isActive
            ? exerciseLine(s.g, actionsById, we.plannedSets, load, guardrails.data?.names)
            : null;
          return line ? [[we.id, line] as const] : [];
        })
      ),
    [detail.exercises, startByWe, actionsById, isActive]
  );
  /** Eased exercises locked until their ease back in's spot drills are done (spec 2.5) */
  const locks = useMemo(
    () =>
      isActive && guardrails.data
        ? spotLocks(
            detail.exercises.map(we => ({
              id: we.id,
              status: we.status,
              plannedSets: we.plannedSets,
              sets: we.sets,
              guardrail: startByWe.get(we.id)!.g,
            })),
            guardrails.data.actions
          )
        : new Map<string, SpotLock>(),
    [detail.exercises, startByWe, guardrails.data, isActive]
  );
  const lockLineByWe = useMemo(
    () => new Map([...locks].map(([id, l]) => [id, `🔒 Finish the ${l.spot} warm-up first`])),
    [locks]
  );
  /**
   * Another routine's newer target for this routine's exercises (workout/targetHint), while the
   * workout is on. Read again with every reload, so Keep and Use take it away.
   */
  const [targetHints, setTargetHints] = useState<ItemTargetHint[]>([]);
  useEffect(() => {
    setTargetHints(isActive && workout.presetId != null ? loadTargetHints(workout.presetId) : []);
  }, [detail, isActive, workout.presetId]);
  /** "Use 20" per workout_exercise, for the green line's Undo; gone when the screen closes */
  const [usedTargets, setUsedTargets] = useState<Map<string, { used: UsedTarget; text: string }>>(
    new Map()
  );
  const targetHintOf = (we: SessionExercise) =>
    targetHints.find(t => t.exerciseId === we.exerciseId && t.section === we.section);
  const targetLineByWe = useMemo(
    () =>
      new Map(
        detail.exercises.flatMap((we): (readonly [string, TargetLine])[] => {
          const used = usedTargets.get(we.id);
          if (used) return [[we.id, { kind: "used", text: used.text }]];
          const t = targetHints.find(
            h => h.exerciseId === we.exerciseId && h.section === we.section
          );
          if (!t) return [];
          const kind = we.exercise.kind as ExerciseKind;
          return [
            [
              we.id,
              {
                kind: "hint",
                text: targetHintText(kind, t.hint),
                down: t.hint.direction === "down",
                keep: `Keep ${shortTarget(kind, we.targetMin, we.targetMax)}`,
                use: `Use ${shortTarget(kind, t.hint.targetMin, t.hint.targetMax)}`,
              },
            ],
          ];
        })
      ),
    [detail.exercises, targetHints, usedTargets]
  );
  /** The workout-wide fixes' lines at the top: ease in, deload, lighter day */
  const fixLines = useMemo(
    () =>
      isActive
        ? workoutLines(
            guardrails.data?.actions ?? [],
            detail.exercises.map(we => startByWe.get(we.id)!.g)
          )
        : [],
    [guardrails.data, detail.exercises, startByWe, isActive]
  );
  /** Open warnings touching this workout, until its first working set is logged (spec 1.3) */
  const startWarnings = useMemo(() => {
    const logged = detail.exercises.some(
      e => e.section !== "warmup" && e.sets.some(s => !s.warmup && !s.skipped)
    );
    if (mobility || !isActive || logged || !guardrails.data) return [];
    // Running on empty asks for a lighter workout: on Lighter or Minimum it is answered
    return startCards(
      guardrails.data.watched,
      guardrails.data.actions,
      detail.exercises.map(we => ({
        exerciseId: we.exerciseId,
        pattern: we.exercise.pattern,
        section: we.section,
        status: we.status,
        regions: exerciseRegions(we.exercise),
      })),
      workout
    ).filter(w => w.rule !== "empty" || version === "full");
  }, [guardrails.data, detail.exercises, isActive, workout, version, mobility]);
  // Each start card exercise's easier ladder step, for an ease back in's chips (spec 2.5)
  const easier = useMemo(
    () =>
      guardrails.data
        ? easierSteps(
            startWarnings.flatMap(w => w.here ?? []),
            [...guardrails.data.input.exercises.values()]
          )
        : new Map<string, string>(),
    [guardrails.data, startWarnings]
  );
  // The warning whose keep button opened the override sheet
  const [overriding, setOverriding] = useState<Watched | null>(null);
  const overridePast = useMemo(
    () =>
      overriding && guardrails.data
        ? pastTimes(overriding.rule, overriding.key, guardrails.data.input)
        : null,
    [overriding, guardrails.data]
  );
  const exerciseNames = useMemo(() => new Map(exercises.map(e => [e.id, e.name])), [exercises]);
  /** Exercises with a logged working set, which shorten the warm-ups of the ones after them */
  const warmupEarlier = useMemo(
    () =>
      detail.exercises
        .filter(e => e.sets.some(s => !s.warmup && !s.skipped))
        .map(e => ({ exerciseId: e.exerciseId, pattern: e.exercise.pattern })),
    [detail.exercises]
  );
  /** A bodyweight exercise on a ladder can warm up on an easier step of it */
  const warmupStepsOf = (we: SessionExercise) =>
    we.exercise.loadStyle === "bodyweight"
      ? warmupSteps(we.exercise, laddersFor(we.exercise, exercises)).map(s => ({
          ...s,
          // A library exercise keeps its level in the library, not on the row
          level: exerciseInfo(s).level,
        }))
      : [];
  const warmupInputOf = (we: SessionExercise): WarmupInput => ({
    exerciseId: we.exerciseId,
    pattern: we.exercise.pattern,
    loadStyle: we.exercise.loadStyle as LoadStyle,
    first: ghostsByExercise.get(we.id)?.[0] ?? null,
    earlier: warmupEarlier,
    bodyweightKg: workout.bodyweightKg,
    bands: bands.filter(b => !b.archived),
    onBar: usesBar(we.exercise.loadStyle as LoadStyle, exerciseInfo(we.exercise).equipment),
  });
  /** The warm-up box per exercise, only while the workout runs (see workout/warmup) */
  const warmupByWe = useMemo(() => {
    const result = new Map<string, WarmupBox>();
    if (!isActive) return result;
    for (const we of detail.exercises) {
      // An exercise in the Warm-up section is the warm-up, so it gets none of its own
      if (we.section === "warmup") continue;
      const plan = parseWarmupPlan(we.warmupPlan);
      // Warm-ups turned off still show sets added by hand with "Add warm-up"
      if (!we.exercise.warmups && !plan?.length) continue;
      const steps = warmupStepsOf(we);
      const step = warmupStep(we.exercise, steps);
      const input = warmupInputOf(we);
      const box = warmupBox(plan, we.sets, () => {
        if (!we.exercise.warmups) return [];
        const own = warmupSets(input);
        return own.length || !step ? own : stepWarmupSets(input, step);
      });
      if (!box) continue;
      const warmsOnStep = step && box.sets.some(s => s.asExerciseId);
      result.set(
        we.id,
        warmsOnStep
          ? {
              ...box,
              // A step picked after ＋ applies to the sets still to do
              sets: box.sets.map(s => onStep(s, step)),
              step: { exercise: step, choices: steps },
            }
          : box
      );
    }
    return result;
    // warmupStepsOf and warmupInputOf read only the values listed here
  }, [
    detail.exercises,
    ghostsByExercise,
    isActive,
    workout.bodyweightKg,
    bands,
    exercises,
    warmupEarlier,
  ]);
  const rowCount = (we: SessionExercise) =>
    exerciseRows(we.sets, ghostsByExercise.get(we.id)?.length ?? 0).length;

  // Swap exercise: the work sets done on the card stay; the ones still planned can be swapped
  const swapWe = swapping && (detail.exercises.find(e => e.id === swapping.we.id) ?? swapping.we);
  const swapDone = swapWe ? swapWe.sets.filter(s => !s.warmup).length : 0;
  const swapLeft = swapWe
    ? Math.max(1, Math.max(ghostsByExercise.get(swapWe.id)?.length ?? 0, swapDone) - swapDone)
    : 1;
  const swapSuggested = useMemo(() => {
    const own = swapping && exercises.find(e => e.id === swapping.we.exerciseId);
    return own ? { label: "Same movement", items: samePattern(own, exercises) } : undefined;
  }, [swapping?.we.exerciseId, exercises]);

  const cards = useMemo(() => toCards(sortLayout(detail.exercises)), [detail.exercises]);
  const groupByCard = useMemo(() => groupRuns(cards, id => groupByWe.get(id)), [cards, groupByWe]);
  const states = new Map(cards.map(c => [c[0].id, cardState(c)]));
  // The one set to ✓ next, in the whole workout: it glows. It follows on from the card last logged in
  const upCards = cards.map(c =>
    c.map(e => ({ id: e.id, status: e.status, sets: e.sets, rows: rowCount(e) }))
  );
  const nextSet = isActive ? nextSetAt(upCards, lastLoggedCard(upCards)) : null;
  // The rest bar's "Next: …" line: the next warm-up, or the next work set's target (nextTarget)
  const upNextText = (() => {
    const we = nextSet && detail.exercises.find(e => e.id === nextSet.memberId);
    if (!we) return null;
    const box = warmupByWe.get(we.id);
    const kind = we.exercise.kind as ExerciseKind;
    if (box?.sets.length)
      return nextLine(
        we.exercise.name,
        warmupTarget(
          box.total - box.sets.length + 1,
          box.total,
          formatSet(box.sets[0].segments, kind, we.exercise.loadStyle as LoadStyle, bandNames),
          kind
        )
      );
    const work = workRowOf(we.sets, ghostsByExercise.get(we.id) ?? [], nextSet.row);
    const t =
      work && !we.timed
        ? nextSetTarget({
            kind,
            targetMin: we.targetMin,
            targetMax: we.targetMax,
            ghost: work.ghost,
            addedKg: we.exercise.loadStyle === "bodyweight",
            plan: planIds.has(we.exerciseId),
            setNo: work.setNo,
            setCount: work.setCount,
            // Last time's set tells an eased row's aim from the goal's (the line shows no history)
            last: (lastToCompare.get(we.id) ?? [])[work.setNo - 1] ?? null,
          })
        : null;
    return t ? nextLine(we.exercise.name, t) : null;
  })();
  // The max test rows still to do, blue on their cards
  const maxTestByWe = new Map(
    detail.exercises.flatMap(we => {
      const index = isActive ? maxTestPending(we) : null;
      return index != null ? [[we.id, index] as const] : [];
    })
  );
  // An offer shows once a work set with kg is logged, or as its exercise comes up next
  const shownPlanBanners = new Map(
    [...planBannerByWe].filter(([weId, banner]) => {
      if (banner.kind !== "offer") return true;
      const we = detail.exercises.find(e => e.id === weId);
      return (
        !!we && offerShows(we.sets, ghostsByExercise.get(weId) ?? [], nextSet?.memberId === weId)
      );
    })
  );
  const progress = workoutProgress(detail.exercises);

  // The header's Rest button: a rest no logged set started, e.g. after skipping an exercise
  const restByHand = isActive && !paused ? manualRest(cards) : null;
  const startRestByHand = restByHand
    ? async () => {
        const up = nextUp(
          cards.map(c =>
            c.map(e => ({
              id: e.id,
              name: e.exercise.name,
              status: e.status,
              sets: e.sets,
              rows: rowCount(e),
            }))
          ),
          restByHand.cardIndex
        );
        await startRestTimer(
          restByHand.seconds,
          restByHand.workoutExerciseId,
          nextUpText(up),
          true
        );
      }
    : undefined;
  // Every card done or skipped: the Finish workout button slides up from the bottom
  const allDone = isActive && cards.length > 0 && cards.every(c => states.get(c[0].id) !== "open");

  // A section folds once every card in it is done or skipped, after its last confetti
  const done = doneSections(cards.map(c => ({ section: c[0].section, state: cardState(c) })));
  // Cards done on open, or whose confetti has started: a card done since then holds its section
  // open for a render, until the confetti effect below picks it up
  const closedIds = cards.filter(c => states.get(c[0].id) !== "open").map(c => c[0].id);
  const [settled, setSettled] = useState(() => new Set(closedIds));
  const nextSettled = new Set(closedIds.filter(cid => settled.has(cid) || celebrating.has(cid)));
  if (nextSettled.size !== settled.size || [...nextSettled].some(cid => !settled.has(cid)))
    setSettled(nextSettled);
  // A section opened by hand that stops being done (an undo, an added exercise) folds again next time
  if ([...openedSections].some(sec => !done.has(sec)))
    setOpenedSections(new Set([...openedSections].filter(sec => done.has(sec))));
  // Held open: a card mid-confetti, held open since it turned done, or done since the last render
  // (its confetti starts next)
  const holding = new Set(
    cards
      .filter(
        c =>
          celebrating.has(c[0].id) ||
          heldOpen.has(c[0].id) ||
          (isActive && states.get(c[0].id) === "done" && !settled.has(c[0].id))
      )
      .map(c => c[0].section)
  );
  const foldedSections = new Set(
    [...done].filter(sec => !openedSections.has(sec) && !holding.has(sec))
  );
  const folded = (section: string) => foldedSections.has(section as Section);
  const foldSummary = (section: Section) =>
    sectionSummary(
      section,
      detail.exercises
        .filter(we => we.section === section)
        .map(we => ({
          status: we.status,
          sets: we.sets.map(s => ({
            warmup: s.warmup,
            skipped: s.skipped,
            seconds: s.segments.reduce((sum, g) => sum + (g.seconds ?? 0), 0),
          })),
          rowSeconds: we.timed
            ? rowSeconds(we.targetMin, we.targetMax)
            : toTimedTarget(we.exercise.kind, we.targetMin, we.targetMax, we.exercise.perSide)
                .targetMax,
        }))
    );
  const toggleSection = (section: Section) =>
    setOpenedSections(o => {
      const next = new Set(o);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  // The bottom + Exercise adds to Accessory once there is one, else to Main
  const bottomSection: Section = cards.some(c => c[0].section === "accessory")
    ? "accessory"
    : "main";
  // A done or skipped card is collapsed, unless opened by hand or held open since it turned done
  const isCollapsed = (id: string) =>
    (states.get(id) ?? "open") !== "open" && !toggled.has(id) && !heldOpen.has(id);
  // The swipe-to-skip hint (roadmap 9 ③): the first row on screen a swipe can skip
  const skipHint = useSkipHint(
    workout.id,
    isActive,
    hintRow(
      cards.map(c => ({
        hidden: folded(c[0].section) || isCollapsed(c[0].id),
        members: c.map(we => ({
          id: we.id,
          status: we.status,
          kind: we.exercise.kind,
          timed: we.timed,
          sets: we.sets,
          rows: rowCount(we),
          locked: locks.has(we.id),
        })),
      }))
    )
  );

  // Confetti when a card becomes done during this visit; it stays open (heldOpen). Cards already
  // done on open start collapsed.
  const seen = useRef<Map<string, CardState> | null>(null);
  useEffect(() => {
    const prev = seen.current;
    seen.current = states;
    if (!prev || !isActive) return;
    const fresh = [...states].filter(([id, s]) => s === "done" && prev.get(id) === "open");
    if (!fresh.length) return;
    setCelebrating(c => new Set([...c, ...fresh.map(([id]) => id)]));
    setToggled(t => {
      const next = new Set(t);
      fresh.forEach(([id]) => next.delete(id));
      return next;
    });
    // Open until a set in another card is ticked, so the last set's reps-in-reserve chips stay in
    // view. Only a card finished by a hand ✓: the guided timer's cards fold as before
    const ticked = tickedWe.current;
    tickedWe.current = null;
    const held = fresh
      .map(([id]) => id)
      .filter(id => cards.find(c => c[0].id === id)?.some(m => m.id === ticked));
    if (held.length) setHeldOpen(h => new Set([...h, ...held]));
    // `states` is rebuilt every render; the detail it comes from is the real dependency
  }, [detail]);

  const scrollY = useSharedValue(0);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  /** Each card's top inside the list (under the hero), by its first member's id */
  const cardTops = useRef(new Map<string, number>());
  /** The light version offer's top inside the list, while it shows */
  const offerTop = useRef<number | null>(null);
  /** Set when Unwell is saved mid-workout and the offer isn't laid out yet: it scrolls once it is */
  const scrollToOffer = useRef(false);
  /** The welcome-back sheet after a long pause: its length and the spots whose drills went in again */
  const [welcomeBack, setWelcomeBack] = useState<{ pauseMs: number; spots: string[] } | null>(null);
  const scrollOfferIntoView = (top: number) =>
    scrollRef.current?.scrollTo({
      y: Math.max(0, heroHeight + top - insets.top - SLIM_BAR_HEIGHT - 12),
      animated: true,
    });
  /** After a move in the ••• menu: scroll so the moved card sits just under the slim bar */
  const scrollToCard = (exerciseId: string, ownCard = false) =>
    // After the cards have glided to their new places (GLIDE is 450 ms)
    setTimeout(() => {
      // A section move leaves it on its own card; this render's cards still show the old layout
      const head = ownCard ? exerciseId : cards.find(c => c.some(m => m.id === exerciseId))?.[0].id;
      const top = head ? cardTops.current.get(head) : undefined;
      if (top == null) return;
      scrollRef.current?.scrollTo({
        y: Math.max(0, heroHeight + top - insets.top - SLIM_BAR_HEIGHT - 12),
        animated: true,
      });
    }, 500);

  const warmupTimer = useWarmupTimer({
    workoutId: workout.id,
    active: isActive && editable,
    historyReady,
    sections: timerSections,
    loadStyleOf: weId =>
      (detail.exercises.find(e => e.id === weId)?.exercise.loadStyle ?? "bodyweight") as LoadStyle,
    bodyweightKg: workout.bodyweightKg,
    reload,
    onDone: played => {
      // To the next section's first card. `detail.exercises` isn't in card order; `cards` is
      const from = cards.findIndex(c => c[0].section === played);
      const next = cards.slice(from + 1).find(c => c[0].section !== played);
      if (next) scrollToCard(next[0].id);
    },
  });
  // The timer's done screen leads on to the next section still to do, not to Finish workout:
  // the first open one after the section played, else any open one
  const timerNext = useMemo(() => {
    if (allDone) return null;
    const played = SECTIONS.indexOf(warmupTimer.section);
    const open = SECTIONS.filter(sec =>
      cards.some(c => c[0].section === sec && states.get(c[0].id) === "open")
    );
    const next = open.find(sec => SECTIONS.indexOf(sec) > played) ?? open[0];
    return next ? SECTION_LABEL[next] : null;
  }, [warmupTimer.section, allDone, cards, states]);
  // A mobility routine's Play (Training → Mobility) opens the workout with ?play=main: its timer
  // starts once the rows are in
  const { play: playParam } = useLocalSearchParams<{ play?: string }>();
  useEffect(() => {
    if (playParam !== "main" || !isActive || !editable || !historyReady) return;
    if (!timerSections.main?.steps.length) return;
    router.setParams({ play: undefined });
    warmupTimer.startTimer("main");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playParam, isActive, editable, historyReady, timerSections]);
  /** The paused bar's height, so the list's top clears it */
  const [warmupBarHeight, setWarmupBarHeight] = useState(0);

  // Sets actually logged: a set skipped this once holds a row but logs nothing
  const setCount = detail.exercises.reduce(
    (n, we) => n + we.sets.filter(s => !s.skipped).length,
    0
  );
  // Coach marks (roadmap 9 ②). Their targets stay clear of the slim bar and the Finish button
  const hintEdges = {
    top: pinned ? insets.top + SLIM_BAR_HEIGHT : insets.top,
    bottom: insets.bottom + (allDone ? FINISH_DOCK_HEIGHT : 0),
  };
  // Any sheet or menu up, the screen's own or the app's (the bubble ask): the hints wait, so they
  // never hold the slot behind it (the sheets have their own)
  const anySheetOpen = useAnySheetOpen();
  const sheetOpen = anySheetOpen || menuOpen || stepMenuFor !== null;
  // reserve: the first time the chips open under a ticked set, once its card has glided into place
  const [reserveHintSet, setReserveHintSet] = useState<string | null>(null);
  const [reserveHintReady, setReserveHintReady] = useState(false);
  useEffect(() => {
    if (!reserveHintSet) return;
    const t = setTimeout(() => setReserveHintReady(true), SLIDE_IN_MS);
    return () => clearTimeout(t);
  }, [reserveHintSet]);
  const reserveHint = useHint("reserve", isActive && !sheetOpen && reserveHintReady, hintEdges);
  const { targetRef: reserveRef } = reserveHint;
  // The chips under a set open (an id) or close (null). Leaving the chips the coach mark points at
  // (a pick, another set ticked, an undo) closes it for good once it showed; answered before it
  // showed, it waits for the next set's chips
  const { show: reserveShown, close: closeReserve, dismiss: dismissReserve } = reserveHint;
  const askReserveFor = (id: string | null) => {
    if (reserveHintSet && id !== reserveHintSet) {
      if (reserveShown) closeReserve();
      else {
        dismissReserve();
        setReserveHintSet(null);
        setReserveHintReady(false);
      }
    }
    setAskingSetId(id);
  };
  // rest: the first countdown, after the reserve hint so the two come in the order they matter
  const resting = useSyncExternalStore(subscribeRestTimer, () => getStoredRestTimer() !== null);
  const reserveSeen = useHintSeen("reserve");
  const restHint = useHint(
    "rest",
    isActive &&
      !sheetOpen &&
      resting &&
      askingSetId == null &&
      (reserveSeen || reserveHintSet == null)
  );
  const { targetRef: restRef } = restHint;
  // readiness: the card at the start
  const readinessShows =
    !mobility &&
    showReadiness(workout, {
      loggedSets: setCount,
      dismissed: readinessDismissed,
      reopened: readinessReopened,
    });
  const readinessHint = useHint("readiness", isActive && !sheetOpen && readinessShows, hintEdges);
  const { targetRef: readinessRef } = readinessHint;
  // A scroll hides them (not seen); once it rests, any whose target is still on screen comes back
  const hintScroll = useHintScroll(reserveHint, restHint, readinessHint);
  const { moving: hintsMoving, endDrag: hintsEndDrag, settled: hintsSettled } = hintScroll;
  // The hero sits in the list: when it changes size (the rest strip ends), the rows below move
  const { relayout: relayoutReserve } = reserveHint;
  const { relayout: relayoutReadiness } = readinessHint;
  useEffect(() => {
    relayoutReserve();
    relayoutReadiness();
  }, [heroHeight, relayoutReserve, relayoutReadiness]);
  const onScroll = useAnimatedScrollHandler({
    onScroll: e => {
      scrollY.value = e.contentOffset.y;
    },
    onBeginDrag: () => runOnJS(hintsMoving)(),
    onEndDrag: () => runOnJS(hintsEndDrag)(),
    onMomentumBegin: () => runOnJS(hintsMoving)(),
    onMomentumEnd: () => runOnJS(hintsSettled)(),
  });
  const pinAt = Math.max(1, heroHeight - insets.top - SLIM_BAR_HEIGHT);
  // The paused warm-up bar rides just under the header, then sticks under the slim bar
  const warmupBarStyle = useAnimatedStyle(() => ({
    top: Math.max(insets.top + SLIM_BAR_HEIGHT + 8, heroHeight + 12 - scrollY.value),
  }));
  useAnimatedReaction(
    () => scrollY.value > pinAt,
    (now, before) => {
      if (now !== before) runOnJS(setPinned)(now);
    }
  );

  /** Keeps a planned row's change; only ✓ logs it. */
  const savePlanned = async (we: SessionExercise, index: number, draft: SetDraft) => {
    setEditing(null);
    await setSessionPlannedDraft(we, index, draft);
    reload();
  };

  /**
   * After a set is saved in the editor: when rows after it aren't logged yet and would change, a
   * toast offers them what this edit changed (workout/fillSets). `edited` is the saved row: a
   * planned row's index, a logged set's id, or a new set logged just now.
   */
  const offerFill = (
    we: SessionExercise,
    before: SetDraft | null,
    after: SetDraft,
    edited: { ghostIndex: number } | { setId: string } | "new"
  ) => {
    if (after.warmup) return;
    const work = we.sets.filter(s => !s.warmup);
    const [setNo, start] =
      edited === "new"
        ? [work.length + 1, work.length + 1]
        : "ghostIndex" in edited
          ? [edited.ghostIndex + 1, edited.ghostIndex + 1]
          : [work.findIndex(s => s.id === edited.setId) + 1, work.length];
    const ghosts = (ghostsByExercise.get(we.id) ?? []).slice(start);
    const next = fillRows(before, after, ghosts);
    const rows = next.flatMap((draft, i) =>
      draft && JSON.stringify(draft) !== JSON.stringify(ghosts[i])
        ? [{ index: start + i, draft }]
        : []
    );
    if (!rows.length || setNo < 1) return;
    const kind = we.exercise.kind as ExerciseKind;
    const label = setsLabel(rows.map(r => r.index));
    const Label = `${label[0].toUpperCase()}${label.slice(1)}`;
    const many = rows.length > 1;
    setToast({
      id: toastId.current++,
      title: `Set ${setNo} is ${formatSet(after.segments, kind, we.exercise.loadStyle as LoadStyle, bandNames)}`,
      detail: `Same for ${label}?`,
      ms: UNDO_MS,
      action: {
        label: "Apply",
        onPress: () => {
          const was = setSessionPlannedRows(we.id, rows);
          reload();
          setToast({
            id: toastId.current++,
            title: `${Label} updated`,
            detail: `Tap Undo to put ${many ? "them" : "it"} back`,
            ms: UNDO_MS,
            action: {
              label: "Undo",
              onPress: () => {
                restoreSessionPlannedRows(we.id, was);
                reload();
                setToast({
                  id: toastId.current++,
                  title: "Undone",
                  detail: `${Label} ${many ? "are back as they were" : "is back as it was"}`,
                });
              },
            },
          });
        },
      },
    });
  };

  /** Dev only: logs every set left in the Warm-up section as planned, to get to the main work fast */
  const confirmWarmupSection = () =>
    guard(() => {
      for (const we of detail.exercises.filter(e => e.section === "warmup")) {
        const done = we.sets.filter(x => !x.warmup).length;
        for (const ghost of (ghostsByExercise.get(we.id) ?? []).slice(done))
          // A row with no plan has nothing to log
          if (ghost)
            confirmSet(
              we.id,
              ghost,
              we.exercise.loadStyle as LoadStyle,
              workout.bodyweightKg,
              null
            );
      }
      reload();
    });
  /**
   * The rest that logging `draft` as a new set of `we` starts: its seconds and the next-up line,
   * or null when none does (the workout isn't running, a superset moves on, or it was the last set).
   */
  const restAfterLog = (we: SessionExercise, draft: SetDraft, warmupRest?: number) => {
    if (!isActive) return null;
    const next = warmupRest
      ? ({ kind: "timer", seconds: warmupRest } as const)
      : afterConfirm(
          detail.exercises.map(e => ({ ...e, rows: rowCount(e) })),
          we.id,
          we.sets.length,
          draft.warmup
        );
    if (next.kind !== "timer") return null;
    // `detail` is from before this confirm, so count the new set in by hand
    const withNew = (e: SessionExercise) => {
      const sets = e.id === we.id ? [...e.sets, { warmup: draft.warmup }] : e.sets;
      const ghosts = ghostsByExercise.get(e.id)?.length ?? 0;
      return {
        id: e.id,
        name: e.exercise.name,
        status: e.status,
        sets,
        rows: exerciseRows(sets, ghosts).length,
      };
    };
    const up = nextUp(
      cards.map(c => c.map(withNew)),
      Math.max(
        0,
        cards.findIndex(c => c.some(e => e.id === we.id))
      )
    );
    // Nothing left to do: no rest after the last set, the finish comes next
    if (!up) return null;
    return {
      seconds: next.seconds,
      // Between planned warm-ups the next row is the next warm-up, not set 1
      text:
        warmupRest && warmupRest !== LAST_WARMUP_REST_SEC
          ? `Next: ${we.exercise.name} · warm-up`
          : nextUpText(up),
    };
  };

  /**
   * Logs a new set, or changes `setId`. `warmupRest` is set for a warm-up planned by the warm-up
   * box: it rests that long, where a warm-up marked by hand rests not at all. `noRest` is for an
   * ended activity clock: climbing or a run needs no rest timer after it.
   */
  const save = async (
    we: SessionExercise,
    given: SetDraft,
    setId?: string,
    warmupRest?: number,
    noRest = false
  ) => {
    const loadStyle = we.exercise.loadStyle as LoadStyle;
    let draft = given;
    // A new work set without settings (✓ on a row with no ghost) takes the strip's values
    if (!setId && !draft.warmup && !draft.settings) {
      const values = stripValues(we);
      if (values) draft = { ...draft, settings: values };
    }
    // A ghost from last time may carry settings the exercise no longer has
    if (!setId && draft.settings && !settingsByWe.has(we.id)) {
      const { settings: _gone, ...rest } = draft;
      draft = rest;
    }
    let newId: string | undefined;
    if (setId) {
      updateSet(setId, draft, loadStyle, workout.bodyweightKg);
    } else {
      // Worked out before the confirm, from the sets as they were
      const rest = noRest ? null : restAfterLog(we, draft, warmupRest);
      // The rest timer that ran before this set, if it belongs to this exercise or its superset
      const restSec = restForSet(takeLastRest(), we.id, detail.exercises);
      newId = confirmSet(we.id, draft, loadStyle, workout.bodyweightKg, restSec);
      const kind = rowKind(we.exercise.kind, we.timed);
      const asks = asksReserve({ ...draft, skipped: false }, kind, we.section, we.timed);
      askReserveFor(asks ? newId! : null);
      // The first time the chips open, the coach mark explains them before any pick
      if (asks && newId && !isHintSeen("reserve")) setReserveHintSet(s => s ?? newId!);
      // A ✓ in another card folds the cards held open since they turned done
      const cardId = cards.find(c => c.some(m => m.id === we.id))?.[0].id;
      setHeldOpen(h => (cardId && h.has(cardId) ? new Set([cardId]) : new Set()));
      tickedWe.current = we.id;
      if (rest) {
        await startRestTimer(rest.seconds, we.id, rest.text);
        // Once per workout: a muted phone skips the beeps, so say so instead of failing quietly
        if (!warnedMuted.current && isMediaMuted()) {
          warnedMuted.current = true;
          setToast({
            id: toastId.current++,
            title: "Media volume is off",
            detail: "The rest timer won't beep until you turn it up",
          });
        }
      } else if (isActive) await clearRestTimer();
    }
    setEditing(null);
    reload();
    return newId;
  };

  /** One more planned row under the card's rows (logged or not); ✓ logs it like any other */
  /** The ⋯ plan page's save: only what it changed; kg and sets stay in this workout */
  const applyPlan = async (we: SessionExercise, plan: PlanChanges, alsoRoutine: boolean) => {
    const routine = alsoRoutine ? workout.presetId : null;
    if (plan.kg !== undefined) {
      await setSessionExerciseLoad(we.id, plan.kg);
      // The open rows take it too, so a kg lighter than last time's sticks
      const rows = rowsAtKg(we, ghostsByExercise.get(we.id) ?? [], plan.kg);
      if (rows.length) setSessionPlannedRows(we.id, rows);
    }
    if (plan.sets != null) await setSessionExerciseSets(we.id, plan.sets);
    if (plan.goal) setSessionExerciseTarget(we, plan.goal.min, plan.goal.max, routine);
    if (plan.restSec !== undefined && restTarget)
      setSessionExerciseRest(restTarget, plan.restSec, routine);
  };
  /**
   * "15 → 20 kg · +1 kg every 4 weeks": a tendon plan on the plan page; null with none. Added
   * weight on bodyweight reads "+10 → +25 kg", as on the calendar chip.
   */
  const planLine = (plan: ReturnType<typeof plans.get>, loadStyle: string) => {
    if (!plan) return null;
    const plus = loadStyle === "bodyweight" ? "+" : "";
    const every = `every ${plan.weeksPerStep} ${plan.weeksPerStep === 1 ? "week" : "weeks"}`;
    return `${plus}${kgText(plan.loadKg)} → ${plus}${kgText(plan.targetKg)} kg · +${kgText(plan.stepKg)} kg ${every}`;
  };

  const addPlannedSet = async (we: SessionExercise) => {
    const work = we.sets.filter(s => !s.warmup).length;
    const rows = Math.max(ghostsByExercise.get(we.id)?.length ?? 0, work) + 1;
    await setSessionExerciseSets(we.id, rows);
    return rows;
  };

  const guard = (action: () => void) => {
    // A new change ends the chance to undo the last one: its snapshot doesn't hold this change
    setToast(t => (t?.action ? null : t));
    const run = () => {
      if (workout.status !== "finished" || unlocked) return action();
      // A function in state must be wrapped, or React calls it as an updater
      setAskChange(() => action);
    };
    // Touching a set of a paused workout resumes it, so no set is saved on a stopped clock. After
    // a long pause the welcome-back sheet comes first: the touch is dropped, so a set on an eased
    // exercise can't be logged before its spot drills lock it again
    if (paused) {
      resume().then(opened => {
        if (!opened) run();
      });
      return;
    }
    run();
  };

  // The ready warm-up for today's exercises (roadmap 13); ✕ hides it for the routine (or this
  // workout without one)
  const readyHiddenKey =
    workout.presetId != null
      ? `readyWarmupHidden:preset:${workout.presetId}`
      : `readyWarmupHidden:workout:${workout.id}`;
  const [readyHidden, setReadyHidden] = useState(() => {
    try {
      return Storage.getItemSync(readyHiddenKey) === "1";
    } catch {
      return false;
    }
  });
  const hideReady = () => {
    setReadyHidden(true);
    try {
      Storage.setItemSync(readyHiddenKey, "1");
    } catch {}
  };
  const [readySheet, setReadySheet] = useState(false);
  const [gapSheet, setGapSheet] = useState(false);

  /**
   * The running activity clock (a duration or distance exercise), one per workout. Kept in storage
   * as times, so it carries on while the app is closed.
   */
  const activityKey = `activityClock:workout:${workout.id}`;
  const [storedClock, setStoredClock] = useState<ActivityClock | null>(() => {
    try {
      return JSON.parse(Storage.getItemSync(activityKey) ?? "null");
    } catch {
      return null;
    }
  });
  const setActivityClock = (c: ActivityClock | null) => {
    setStoredClock(c);
    try {
      if (c) Storage.setItemSync(activityKey, JSON.stringify(c));
      else Storage.removeItemSync(activityKey);
    } catch {}
  };
  // A clock whose exercise was removed or already logged is left behind
  const activityWe = storedClock
    ? detail.exercises.find(
        e => e.id === storedClock.workoutExerciseId && !e.sets.some(s => !s.warmup && !s.skipped)
      )
    : undefined;
  const activityClock = activityWe ? storedClock : null;
  /** End: a duration logs its minutes; a run logs its time, then asks km and heart rate */
  const endActivity = async (we: SessionExercise, clock: ActivityClock) => {
    const seconds = loggedSeconds(we.exercise.kind, elapsedSec(clock, Date.now()));
    setActivityClock(null);
    const draft = runDraft(null, seconds, null);
    const setId = await save(we, draft, undefined, undefined, true);
    // The time is in already: closing the sheet keeps it
    if (we.exercise.kind === "distance" && setId) setEditing({ we, setId, draft });
  };
  const body = useBodyRows();
  const spotHidden = useSpotWarmupHidden(`spotWarmupHidden:workout:${workout.id}`);
  const exerciseById = useMemo(() => new Map(exercises.map(e => [e.id, e])), [exercises]);
  const readyItems = detail.exercises.flatMap(we => {
    const e = exerciseById.get(we.exerciseId);
    return e ? [{ name: e.name, pattern: e.pattern, section: we.section }] : [];
  });
  const readyKey = pickWarmup(readyItems);
  const ready = readyWarmup(readyKey, exerciseById);
  const readyMissing = missingDrills(
    ready,
    detail.exercises.map(we => we.exerciseId)
  );
  // Ready warm-ups already in today's Warm-up (from the routine or added here): the sheet opens
  // on the next one
  const readyIn = warmupsIn(
    detail.exercises.filter(we => we.section === "warmup").map(we => we.exerciseId),
    exerciseById
  );
  // Before any work set: a warm-up after the main work has started is too late to suggest
  const beforeWork =
    !mobility &&
    editable &&
    workout.status !== "finished" &&
    readyItems.some(i => i.section !== "warmup") &&
    !detail.exercises.some(
      we => we.section !== "warmup" && we.sets.some(s => !s.skipped && !s.warmup)
    );
  const canSuggest = beforeWork && !readyHidden;
  // Spots whose drills an ease back in requires here: no optional card for them (spec 2.5)
  const requiredSpots = new Set(
    (guardrails.data?.actions ?? []).flatMap(a => {
      if (a.fix?.kind !== "easeSpot") return [];
      const required = detail.exercises.some(we => {
        const g = startByWe.get(we.id)!.g;
        return g?.drill && !g.undone && g.actionIds.includes(a.id);
      });
      const key = spotWarmupFor(a.fix.spot)?.key;
      return required && key ? [key] : [];
    })
  );
  // Gentle drills for spots sore lately, at most two cards; Not now hides one for this workout
  const sore =
    beforeWork && body
      ? soreSpots(body.rows, body.now, {
          library: exerciseById,
          haveIds: detail.exercises.map(we => we.exerciseId),
          hidden: key => spotHidden.isHidden(key) || requiredSpots.has(key),
        }).slice(0, 2)
      : [];
  // "Another" on a sore spot's drill (any spot sore lately, whatever the cards above hide). Drills
  // skipped here are kept for this workout; a card whose own drill is skipped has none left
  const drillSkipKey = `drillSkipped:workout:${workout.id}`;
  const [drillSkips, setDrillSkipsState] = useState<Record<string, string[]>>(() => {
    try {
      return JSON.parse(Storage.getItemSync(drillSkipKey) ?? "{}");
    } catch {
      return {};
    }
  });
  const setDrillSkips = (next: Record<string, string[]>) => {
    setDrillSkipsState(next);
    try {
      Storage.setItemSync(drillSkipKey, JSON.stringify(next));
    } catch {}
  };
  const drillLibrary = useMemo(
    () =>
      exercises.map((e): DrillCandidate => ({
        id: e.id,
        name: e.name,
        kind: e.kind,
        pattern: e.pattern,
        archived: e.archived,
        primary: exerciseInfo(e).muscles.primary,
        areas: parseAreas(e),
        equipment: exerciseInfo(e).equipment,
      })),
    [exercises]
  );
  const drillPools: SpotPool[] =
    editable && workout.status !== "finished" && body
      ? soreSpots(body.rows, body.now, { library: exerciseById }).map(s => ({
          spot: s.warmup,
          drills: drillPool(s.warmup, drillLibrary),
        }))
      : [];
  const drillSwapByWe = new Map<string, DrillSwap>();
  const haveIds = detail.exercises.map(we => we.exerciseId);
  // Each sore card with the drills its Another goes through; one added with swaps is done
  const soreCards = sore
    .map(spot => ({
      spot,
      pool:
        drillPools.find(p => p.spot.key === spot.warmup.key)?.drills ??
        drillPool(spot.warmup, drillLibrary),
      skipped: drillSkips[spot.warmup.key] ?? [],
    }))
    .filter(c => !cardDone(c.spot.warmup.drills, c.pool, haveIds, c.skipped));
  for (const we of detail.exercises) {
    if (we.section !== "warmup" || we.status === "skipped" || we.sets.length) continue;
    const pool = poolOf(we.exerciseId, drillPools);
    if (!pool) continue;
    const key = pool.spot.key;
    const skipped = drillSkips[key] ?? [];
    const swapTo = (d: WarmupDrill, skips: string[]) =>
      guard(() => {
        const e = exerciseById.get(d.exerciseId);
        replaceSessionDrill(
          we.id,
          d.exerciseId,
          drillSeconds(d.target, e?.kind ?? "reps", e?.perSide)
        );
        setDrillSkips({ ...drillSkips, [key]: skips });
        reload();
      });
    if (skipped.includes(we.exerciseId)) {
      drillSwapByWe.set(we.id, {
        kind: "empty",
        label: pool.spot.label,
        skipped: skipped
          .filter(id => !haveIds.includes(id))
          .map(id => ({ id, name: exerciseById.get(id)?.name ?? "Drill" })),
        onDrop: () =>
          guard(() => {
            menuSnapshot.current = snapshotSession(workout.id);
            removeSessionExercise(we.id);
            reload();
            offerUndo(`Dropped ${we.exercise.name}`, we.exercise.name);
          }),
        onUse: id => {
          const d = pool.drills.find(x => x.exerciseId === id);
          if (d)
            swapTo(
              d,
              skipped.filter(x => x !== id)
            );
        },
      });
    } else {
      drillSwapByWe.set(we.id, {
        kind: "another",
        label: pool.spot.label,
        skipped: skipped.length,
        onAnother: () => {
          const skips = [...skipped, we.exerciseId];
          const next = nextDrill(pool.drills, haveIds, skips);
          if (next) swapTo(next, skips);
          else setDrillSkips({ ...drillSkips, [key]: skips });
        },
      });
    }
  }
  // What today's Warm-up has, and what the work loads: an empty Warm-up gets the ready warm-up
  // card, one that misses a joint a small line with drills for it, a covering one nothing
  const live = detail.exercises.filter(we => we.status !== "skipped");
  const warmupIds = live.filter(we => we.section === "warmup").map(we => we.exerciseId);
  const workIds = live.filter(we => we.section !== "warmup").map(we => we.exerciseId);
  const showReady = canSuggest && !warmupIds.length && readyMissing.length > 0;
  // The suggested warm-up's drills first, then every other ready warm-up's
  const gapPool = [
    ...new Map(
      [ready, ...READY_WARMUPS.map(w => readyWarmup(w.key, exerciseById))]
        .flatMap(w => w.drills)
        .map(d => [d.exerciseId, d] as const)
    ).values(),
  ];
  const gap = canSuggest
    ? warmupGap(
        workIds,
        warmupIds,
        gapPool.map(d => d.exerciseId),
        id => jointsOfExercise(exerciseById.get(id))
      )
    : null;
  const gapDrills = gap ? gapPool.filter(d => gap.drillIds.includes(d.exerciseId)) : [];
  const routineAdd = preset ? `Add to ${preset.title}` : "Add to today";
  /**
   * For a ready warm-up ("Pull warm-up") and a sore spot's drills ("Traps / neck drills"); with
   * `routine`, into the routine's Warm-up too, so the next workout has them
   */
  const addReady = (title: string, drills: WarmupDrill[], routine = false) =>
    guard(() => {
      if (!drills.length) return;
      const snapshot = snapshotSession(workout.id);
      const timed = drills.map(d => ({
        exerciseId: d.exerciseId,
        target: drillSeconds(
          d.target,
          exerciseById.get(d.exerciseId)?.kind ?? "reps",
          exerciseById.get(d.exerciseId)?.perSide
        ),
      }));
      addSessionWarmup(workout.id, timed);
      const routineIds =
        routine && workout.presetId != null ? addRoutineWarmup(workout.presetId, timed) : [];
      reload();
      setToast({
        id: toastId.current++,
        title: `${title} added${routineIds.length && preset ? ` to ${preset.title}` : ""}`,
        detail: "Tap Undo to take it out",
        ms: UNDO_MS,
        action: {
          label: "Undo",
          onPress: () => {
            restoreSession(snapshot);
            removeTemplateItems(routineIds);
            reload();
            setToast({
              id: toastId.current++,
              title: "Undone",
              detail: `${title} ${title.endsWith("drills") ? "are" : "is"} out again`,
            });
          },
        },
      });
    });

  /** After a guardrail change: the warnings, the workout and the calendar card */
  const reloadGuardrails = () => {
    guardrails.reload();
    reload();
    reloadWorkoutStatus();
  };
  const fixNow = (w: Watched) =>
    once(() =>
      guard(() => {
        applyFixNow(workout.id, w);
        reloadGuardrails();
      })
    );
  /** An Undo that would remove an added-back exercise with logged sets asks first, as Remove does */
  const confirmUndo = (losses: UndoLoss[], run: () => void) => {
    const ask = undoConfirm(losses);
    if (!ask) return run();
    Alert.alert(ask.title, ask.message, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: run },
    ]);
  };
  const undoScope = (scope: { weId: string } | { actionId: string }) =>
    undoLosses(
      detail.exercises.map(we => ({
        id: we.id,
        name: we.exercise.name,
        guardrail: startByWe.get(we.id)!.g,
        sets: we.sets.length,
      })),
      scope
    );
  const undoWorkoutFix = (actionId: string) =>
    guard(() =>
      confirmUndo(undoScope({ actionId }), () => {
        undoGuardrailOnWorkout(workout.id, actionId);
        reloadGuardrails();
      })
    );

  /** A locked exercise tapped or logged: skip its spot warm-up, which opens it (spec 2.5) */
  const askSkipWarmup = (we: SessionExercise, lock = locks.get(we.id)) => {
    if (!lock) return;
    const what = lock.drills.includes(we.id)
      ? `This drill warms up your ${lock.spot}, which is easing back in after pain.`
      : `${we.exercise.name} is easing your ${lock.spot} back in after pain.`;
    setAskSkip({
      actionId: lock.actionId,
      body:
        `${what} The drills get it ready; skipping marks the ones left as skipped and opens the ` +
        "eased exercises.",
    });
  };
  /** A handler that logs a set, asking first while the exercise is locked */
  const whenOpen =
    <A extends unknown[]>(run: (we: SessionExercise, ...args: A) => void) =>
    (we: SessionExercise, ...args: A) =>
      locks.has(we.id) ? askSkipWarmup(we) : run(we, ...args);

  const progressWe = progressFor ? detail.exercises.find(e => e.id === progressFor) : undefined;

  const liveHandlers: CardHandlers = {
    onLocked: askSkipWarmup,
    onActivityStart: whenOpen((we, startedAt?: number) =>
      guard(() => {
        const start = () => setActivityClock(startClock(we.id, startedAt ?? Date.now()));
        if (!activityWe || !activityClock || activityWe.id === we.id) return start();
        // One clock at a time: the running one ends first
        const other = activityWe.exercise.name.toLowerCase();
        Alert.alert(
          `${activityWe.exercise.name} is still going`,
          `End ${other} and start ${we.exercise.name.toLowerCase()}?`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: `End ${other}`,
              onPress: async () => {
                await endActivity(activityWe, activityClock);
                start();
              },
            },
          ]
        );
      })
    ),
    onActivityPause: () =>
      guard(() => activityClock && setActivityClock(pauseClock(activityClock, Date.now()))),
    onActivityResume: () =>
      guard(() => activityClock && setActivityClock(resumeClock(activityClock, Date.now()))),
    onActivityEnd: we => guard(() => activityClock && endActivity(we, activityClock)),
    // Read only, so no guard: it works on a finished or paused workout as is
    onInfo: we => setInfoFor(we.exercise),
    // Read only too, like the info page
    onProgress: we => setProgressFor(we.id),
    onConfirmGhost: whenOpen((we, ghost: SetDraft) => guard(() => save(we, ghost))),
    onAddWarmups: (we, sets) =>
      guard(() => {
        setWarmupPlan(we.id, sets);
        reload();
      }),
    onWarmupMenu: we => guard(() => setWarmupMenu(we)),
    onWarmupSkip: we =>
      guard(() => {
        setWarmupPlan(we.id, []);
        reload();
      }),
    onWarmupStep: we => guard(() => setWarmupStepFor(we)),
    onEditWarmup: (we, index) =>
      guard(() => {
        const box = warmupByWe.get(we.id);
        const s = box?.sets[index];
        if (s)
          setEditing({
            we,
            warmupIndex: index,
            step: box?.step?.exercise,
            draft: { ...s, warmup: true },
          });
      }),
    onConfirmWarmup: whenOpen((we, draft: SetDraft, last: boolean) =>
      guard(() =>
        save(
          we,
          { ...draft, warmup: true },
          undefined,
          last ? LAST_WARMUP_REST_SEC : WARMUP_REST_SEC
        )
      )
    ),
    onOpenRow: (we, row) =>
      // A logged row opens as ever; a planned one would log a set
      !row.setId && locks.has(we.id)
        ? askSkipWarmup(we)
        : guard(() =>
            setEditing({
              we,
              setId: row.setId,
              ghostIndex: row.ghostIndex,
              // A blank planned row starts at the routine's kg; logged and ghost rows keep theirs
              draft: row.draft ?? draftWithLoad(null, we.exercise.perSide, we.targetLoadKg),
            })
          ),
    onAddSet: we =>
      guard(async () => {
        const rows = await addPlannedSet(we);
        await reload();
        setFreshId(we.id);
        cheer(`Set ${rows} added · ${we.exercise.name}`);
      }),
    onRemoveSet: (we, sets) =>
      guard(async () => {
        await setSessionExerciseSets(we.id, sets);
        reload();
      }),
    // One guard for the whole round: two guards in a row would ask twice on a finished workout
    // (the second ask replacing the first) and resume a paused one twice
    onAddRound: members =>
      guard(async () => {
        let round = 0;
        for (const we of members) round = Math.max(round, await addPlannedSet(we));
        await reload();
        setFreshId(members.at(-1)?.id ?? null);
        cheer(`Round ${round} added`);
      }),
    onRemoveRound: removals =>
      guard(async () => {
        for (const r of removals) await setSessionExerciseSets(r.we.id, r.sets);
        reload();
      }),
    onMenu: we =>
      guard(() => {
        menuSnapshot.current = snapshotSession(workout.id);
        moved.current = false;
        setMenuFor(we);
      }),
    onDeleteSet: setId =>
      guard(() => {
        deleteSet(setId);
        reload();
      }),
    onEditRest: set => setRestEdit(set),
    onReserve: (setId, reserve) => {
      setSetReserve(setId, reserve);
      askReserveFor(null);
      reload();
    },
    onAskReserve: setId => {
      askReserveFor(setId);
    },
    onSkipSet: whenOpen(we =>
      guard(() => {
        setSkipWhy(skipSet(we.id));
        skipHint.swiped();
        reload();
      })
    ),
    onUndoSet: (we, setId) =>
      guard(async () => {
        deleteSet(setId);
        if (askingSetId === setId) askReserveFor(null);
        // The rest it started goes too
        if (getStoredRestTimer()?.workoutExerciseId === we.id) await clearRestTimer();
        reload();
      }),
    onNote: setId => setNotingSetId(setId),
    onNotePlanned: (we, index, draft) => setNotingPlanned({ we, index, draft }),
    onUseStep: we => takeStep(we),
    onPlanUse: we => {
      const banner = planBannerByWe.get(we.id);
      if (banner?.kind === "offer") return guard(() => setPlanSheetFor(we));
      const plan = plans.get(we.exerciseId);
      if (banner?.kind !== "due" || !plan) return;
      // Only the plan moves, not the routine: the rows replan at its new kg once it reloads
      guard(() => {
        if (planStepping.current) return;
        planStepping.current = true;
        const step = { fromKg: plan.loadKg, done: we.sets.filter(s => !s.warmup).length };
        stepPlan(plan.id)
          .then(({ plan: next, reached }) => {
            setPlanSeen({
              ...planHere,
              stepped: new Map(planHere.stepped).set(we.exerciseId, step),
              reached: reached
                ? new Map(planHere.reached).set(we.exerciseId, next.loadKg)
                : planHere.reached,
            });
            reloadPlans();
          })
          .catch(e => console.warn("Failed to step the tendon plan", e))
          .finally(() => {
            planStepping.current = false;
          });
      });
    },
    onPlanChip: we => guard(() => setPlanSheetFor(we)),
    onPlanLater: we => {
      const banner = planBannerByWe.get(we.id);
      if (!banner) return;
      hidePlanBanner(we.exerciseId);
      if (banner.kind === "offer")
        dismissOffer(we.exerciseId, banner.offer.kind)
          .then(reloadPlans)
          .catch(e => console.warn("Failed to dismiss the plan offer", e));
    },
    onStepNotYet: we => {
      const s = suggestionByWe.get(we.id);
      if (!s || workout.presetId == null) return;
      stepNotYet(
        { presetId: workout.presetId, exerciseId: we.exerciseId, section: we.section },
        s.seenAt
      );
      setSeenByWe(m => new Map(m).set(we.id, s.seenAt));
    },
    onUndoBump: we =>
      guard(() => {
        setBumpUndone(we.id);
        reload();
      }),
    onUndoGuardrail: we => {
      // A required drill's Undo would open the lock without asking: it asks to skip instead
      const g = startByWe.get(we.id)?.g;
      const lock = g?.drill
        ? [...locks.values()].find(l => g.actionIds.includes(l.actionId))
        : undefined;
      if (lock) return askSkipWarmup(we, lock);
      return guard(() =>
        confirmUndo(undoScope({ weId: we.id }), () => {
          undoGuardrailOnExercise(we.id);
          reloadGuardrails();
        })
      );
    },
    onUseTarget: we =>
      guard(() => {
        const t = targetHintOf(we);
        if (!t) return;
        const kind = we.exercise.kind as ExerciseKind;
        // The rows not logged yet take the new target; logged work sets hold the first ghost rows
        const done = we.sets.filter(s => !s.warmup).length;
        const ghosts = ghostsByExercise.get(we.id) ?? [];
        const planned: (SetDraft | null)[] = parsePlannedDrafts(we.plannedDrafts);
        retargetRows(
          ghosts.slice(done),
          kind,
          we.exercise.perSide,
          t.hint.targetMin,
          t.hint.targetMax
        ).forEach((row, i) => {
          while (planned.length < done + i) planned.push(null);
          planned[done + i] = row;
        });
        const used = applyTargetInWorkout(we, t.itemId, t.hint, JSON.stringify(planned));
        if (used) {
          const text = `Now ${shortTarget(kind, t.hint.targetMin, t.hint.targetMax)}, same as ${t.hint.presetTitle}`;
          setUsedTargets(m => new Map(m).set(we.id, { used, text }));
        }
        reload();
      }),
    onSettings: whenOpen((we: SessionExercise, values: SetSettings) =>
      guard(() => {
        // From the first unticked row (the logged work sets, skipped included) to the last
        const from = we.sets.filter(s => !s.warmup).length;
        const count = ghostsByExercise.get(we.id)?.length ?? from + 1;
        setSessionPlannedSettings(we.id, from, Math.max(count, from + 1), values);
        reload();
      })
    ),
    onShiftSeconds: (we, delta) =>
      guard(() => {
        const done = we.sets.filter(x => !x.warmup).length;
        const rows = shiftedRows(ghostsByExercise.get(we.id) ?? [], done, delta);
        setTimedSeconds(we.id, shiftedSeconds(we.targetMin, we.targetMax, delta));
        if (rows.length) setSessionPlannedRows(we.id, rows);
        reload();
      }),
    onKeepTarget: we =>
      guard(() => {
        const t = targetHintOf(we);
        if (!t) return;
        keepTargetHint(t.itemId, t.hint);
        reload();
      }),
    onUndoTarget: we =>
      guard(() => {
        const u = usedTargets.get(we.id);
        if (!u) return;
        undoUsedTarget(u.used);
        setUsedTargets(m => {
          const next = new Map(m);
          next.delete(we.id);
          return next;
        });
        reload();
      }),
  };
  // The cards get handlers that stay the same object and call this render's ones, so a memoized
  // card doesn't draw again for new handlers alone
  const handlersRef = useRef(liveHandlers);
  useLayoutEffect(() => {
    handlersRef.current = liveHandlers;
  });
  const handlers = useMemo(
    () =>
      Object.fromEntries(
        CARD_HANDLER_KEYS.map(key => [
          key,
          (...args: unknown[]) =>
            (handlersRef.current[key] as (...a: unknown[]) => unknown)(...args),
        ])
      ) as CardHandlers,
    []
  );

  // The editor's Delete: the set goes, and so does the rest it started when it was the latest
  /** A warm-up set still to do changed (or deleted with null) in today's plan; nothing is logged */
  const saveWarmupEdit = (we: SessionExercise, index: number, draft: SetDraft | null) => {
    setEditing(null);
    const box = warmupByWe.get(we.id);
    if (!box) return;
    const done = we.sets.filter(s => s.warmup).length;
    // A set done as an easier step stays on it: the editor's draft doesn't carry the step
    const asExerciseId = box.sets[index]?.asExerciseId;
    const edited = draft && asExerciseId ? { ...draft, asExerciseId } : draft;
    setWarmupPlan(
      we.id,
      editWarmupPlan(parseWarmupPlan(we.warmupPlan), done, box.sets, index, edited)
    );
    reload();
  };

  const deleteEditing = async (we: SessionExercise, setId: string) => {
    setEditing(null);
    deleteSet(setId);
    const latest = we.sets.at(-1)?.id === setId;
    if (latest && getStoredRestTimer()?.workoutExerciseId === we.id) await clearRestTimer();
    reload();
  };

  const noting = notingSetId
    ? detail.exercises.flatMap(we => {
        const set = we.sets.find(s => s.id === notingSetId);
        return set ? [{ we, set }] : [];
      })[0]
    : undefined;

  const discardMenu = discardCopy(setCount);

  // Back to wherever the workout was opened from; opening it again resumes it
  // Stays on the screen: the clock stands still and Finish turns into Resume
  const pause = async () => {
    await clearRestTimer();
    await pauseWorkout(workout.id);
    reloadWorkoutStatus();
    reload();
  };

  /** After a long pause: the spot drills go in again first, then the welcome-back sheet */
  const comeBackFrom = (pauseMs: number) => {
    const spots = rewarmSpotDrills(workout.id);
    setWelcomeBack({ pauseMs, spots });
  };

  /** True when it opened the welcome-back sheet */
  const resume = async () => {
    const closed = await resumeWorkout(workout);
    if (closed == null) return false;
    const long = closed >= LONG_PAUSE_MS;
    if (long) comeBackFrom(closed);
    reloadWorkoutStatus();
    reload();
    return long;
  };

  // Opening a paused workout resumed it in the focus effect: show the sheet for that pause here
  useEffect(() => {
    if (!comeBack) return;
    comeBackFrom(comeBack.ms);
    onComeBackSeen();
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comeBack?.at]);

  const discard = async () => {
    setConfirmingDiscard(false);
    await clearRestTimer();
    deleteWorkout(workout.id);
    reloadWorkoutStatus();
    router.back();
  };

  const toggle = (id: string) => {
    // A card held open since it turned done folds on its first tap
    if (heldOpen.has(id)) {
      setHeldOpen(h => {
        const next = new Set(h);
        next.delete(id);
        return next;
      });
      return;
    }
    setToggled(t => {
      const next = new Set(t);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const toggleRef = useRef(toggle);
  useLayoutEffect(() => {
    toggleRef.current = toggle;
  });
  // Each card's fold and confetti-done callbacks, the same functions while the cards stay the same
  const cardIds = cards.map(c => c[0].id).join(",");
  const cardCallbacks = useMemo(
    () =>
      new Map(
        cardIds.split(",").map(id => [
          id,
          {
            onToggle: () => toggleRef.current(id),
            onCelebrated: () =>
              setCelebrating(c => {
                const next = new Set(c);
                next.delete(id);
                return next;
              }),
          },
        ])
      ),
    [cardIds]
  );

  let lastSection: string | null = null;
  let readyShown = false;

  const toastAt = (bottom?: number) =>
    toast && (
      <WorkoutToast
        key={toast.id}
        toast={toast}
        bottom={bottom}
        onDone={() => {
          setToast(null);
          setFreshId(null);
        }}
      />
    );

  /**
   * A picked (or just created) exercise goes to the end of Main, or of Warm-up when its own
   * + Exercise opened the picker, with "Sets for each" sets
   */
  const addPicked = async (
    e: Pick<SelectExercise, "id" | "kind" | "name">,
    preset?: Parameters<typeof addSessionExercise>[4]
  ) => {
    const section = pickSection.current;
    await addSessionExercise(
      workout.id,
      { id: e.id, kind: e.kind as ExerciseKind },
      Math.max(-1, ...detail.exercises.filter(x => x.section === section).map(x => x.position)) + 1,
      setsEach,
      preset,
      section
    );
    reload();
    addedNames.current.push(e.name);
  };

  return (
    <View className="flex-1 bg-background">
      {/* Shrinks the list above the keyboard, so the session note isn't typed blind */}
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <Animated.ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{
            paddingBottom: insets.bottom + 40 + (allDone ? FINISH_DOCK_HEIGHT : 0),
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View
            onLayout={e => {
              const height = e.nativeEvent.layout.height;
              // The rest card comes and goes inside the hero. Scrolled down, the list would jump by
              // its height (away from a set's reps-in-reserve chips), so the scroll follows it
              const grew = heroHeight ? height - heroHeight : 0;
              if (grew && scrollY.value > 0)
                scrollRef.current?.scrollTo({
                  y: Math.max(0, scrollY.value + grew),
                  animated: false,
                });
              setHeroHeight(height);
            }}
          >
            <WorkoutHero
              paused={paused}
              onResume={resume}
              title={title}
              color={color}
              workout={workout}
              active={isActive}
              finishedAt={workout.status === "finished" ? workout.finishedAt : null}
              // After a long pause the answer picked on coming back is the current one
              readiness={workout.resumeReadiness ?? workout.readiness}
              progress={progress}
              onFinish={() => setConfirmingEnd(true)}
              onResults={canReopenResults ? () => setFinishing("reopened") : undefined}
              showMenu={editable}
              onMenu={() => setMenuOpen(true)}
              onRest={startRestByHand}
              note={fixLines.find(l => l.hero)?.hero ?? null}
              upNext={upNextText}
              restRef={pinned ? undefined : restRef}
            />
          </View>
          {/* Room for the paused warm-up bar, which sits here until the header scrolls away */}
          {warmupTimer.view === "bar" && <View style={{ height: warmupBarHeight + 12 }} />}

          <Animated.View layout={GLIDE} className="px-4 pt-5">
            {workout.status === "finished" && workout.source === "app" && (
              <View className="gap-2 mb-6">
                {/* Tappable, as on the finish page: what to aim for. The tutorial dot sits outside
                    the button: beside the text, taking it out dropped the underline on Android */}
                <View className="self-start flex-row items-center gap-2">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityHint="Explains what to aim for"
                    onPress={() => {
                      markHintSeen("rpeAim");
                      setAimOpen(true);
                    }}
                    hitSlop={8}
                    className="active:opacity-70"
                  >
                    <P
                      className="text-[13px] uppercase tracking-wider text-[#a1a1a6]"
                      style={{ textDecorationLine: "underline", textDecorationStyle: "dashed" }}
                    >
                      How hard was it?
                    </P>
                  </Pressable>
                  {!aimSeen && <TutorialDot />}
                </View>
                <RpePicker
                  value={workout.rpe}
                  // Saves straight away, without "This workout is finished": Undo puts it back
                  onChange={n => {
                    const before = workout.rpe;
                    // The calendar card's effort reads the workout status
                    updateWorkout(workout.id, { rpe: n }).then(() => {
                      reload();
                      reloadWorkoutStatus();
                    });
                    setToast({
                      id: toastId.current++,
                      title: "Effort saved",
                      detail: "Tap Undo to put it back",
                      ms: UNDO_MS,
                      action: {
                        label: "Undo",
                        onPress: () => {
                          updateWorkout(workout.id, { rpe: before }).then(() => {
                            reload();
                            reloadWorkoutStatus();
                          });
                          setToast({
                            id: toastId.current++,
                            title: "Undone",
                            detail: "Effort is back as it was",
                          });
                        },
                      },
                    });
                  }}
                />
              </View>
            )}
            {fixLines.map(l => (
              <GuardrailLine
                key={l.actionId}
                className="mb-3"
                text={l.text}
                onUndo={() => undoWorkoutFix(l.actionId)}
              />
            ))}
            {startWarnings.length > 0 && guardrails.data && (
              <View className="gap-3 mb-4">
                {startWarnings.map(w =>
                  w.rule === "empty" ? (
                    <EmptyStartCard
                      key={w.key}
                      warning={w}
                      now={new Date()}
                      onVersion={v => switchVersion(v, "Light version on")}
                      onKeep={() => setOverriding(w)}
                    />
                  ) : (
                    <GuardrailStartCard
                      key={w.key}
                      warning={w}
                      names={guardrails.data!.names}
                      easier={easier}
                      now={new Date()}
                      onFix={fixNow}
                      ease={(() => {
                        const ease = easeInstead(w);
                        return ease ? { warning: ease, onPress: fixNow } : undefined;
                      })()}
                      onKeep={() => setOverriding(w)}
                    />
                  )
                )}
              </View>
            )}
            {soreCards.length > 0 && (
              <View className="gap-3 mb-4">
                {soreCards.map(({ spot, pool, skipped }) => (
                  <SpotWarmupCard
                    key={spot.warmup.key}
                    spot={spot}
                    ago={soreAgo(spot, body!.now)}
                    exerciseById={exerciseById}
                    pool={pool}
                    haveIds={haveIds}
                    skipped={skipped}
                    onSkip={id =>
                      setDrillSkips({ ...drillSkips, [spot.warmup.key]: [...skipped, id] })
                    }
                    onAdd={drills => addReady(`${spot.warmup.label} drills`, drills)}
                    onHide={() => spotHidden.hide(spot.warmup.key)}
                  />
                ))}
              </View>
            )}
            {readinessShows && (
              <View ref={readinessRef} collapsable={false} className="mb-4">
                <ReadinessCard
                  value={workout.readiness}
                  onPick={value => {
                    readinessHint.close();
                    setReadinessReopened(false);
                    // Wrecked or Tired: offer a light version instead of skipping
                    setLightOffer(value <= 2 && version === "full" ? value : null);
                    updateWorkout(workout.id, { readiness: value }).then(() => {
                      reload();
                      // The calendar card's readiness battery reads the workout status
                      reloadWorkoutStatus();
                    });
                  }}
                  onDismiss={() => {
                    readinessHint.close();
                    setReadinessReopened(false);
                    setReadinessDismissed(true);
                    dismissReadiness(workout.id);
                  }}
                />
              </View>
            )}
            {!mobility && isActive && version === "full" && lightOptions.some(o => o.example) && (
              <View
                className="mb-4"
                onLayout={e => {
                  offerTop.current = e.nativeEvent.layout.y;
                  // Saved Unwell from a skipped set: bring its offer into view
                  if (!scrollToOffer.current) return;
                  scrollToOffer.current = false;
                  scrollOfferIntoView(e.nativeEvent.layout.y);
                }}
              >
                <LightVersionOffer
                  options={lightOptions}
                  title={offerWords?.title}
                  sub={offerWords?.sub}
                  onUse={v => {
                    // Answered: it doesn't come back on this workout. Left unanswered, it stays
                    unwell.markShown();
                    setLightOffer(null);
                    unwell.clear();
                    switchVersion(v, "Light version on");
                  }}
                  onKeep={() => {
                    unwell.markShown();
                    setLightOffer(null);
                    unwell.clear();
                  }}
                />
              </View>
            )}
            {cards.map((members, cardIndex) => {
              const id = members[0].id;
              const state = states.get(id) ?? "open";
              const header = members[0].section !== lastSection ? members[0].section : null;
              // The ready warm-up closes the Warm-up section: right before the first other card
              const readyHere =
                (showReady || !!gap) && members[0].section !== "warmup" && !readyShown;
              const noWarmupSection = readyHere && lastSection === null;
              if (readyHere) readyShown = true;
              lastSection = members[0].section;
              const section = members[0].section as Section;
              // A folded section shows one row in place of its header and cards
              const isFolded = folded(section);
              if (isFolded && !header && !readyHere) return null;
              // Main's own + Exercise sits under its last card while Accessory follows
              const mainAddHere =
                editable &&
                section === "main" &&
                bottomSection === "accessory" &&
                cards[cardIndex + 1]?.[0].section !== "main";
              return (
                <Animated.View
                  key={id}
                  layout={GLIDE}
                  onLayout={e => cardTops.current.set(id, e.nativeEvent.layout.y)}
                >
                  {readyHere && (
                    <View className="pb-4 pl-9">
                      {noWarmupSection && (
                        <View className="flex-row pb-2">
                          <SectionHeader section="warmup" />
                        </View>
                      )}
                      {showReady ? (
                        <ReadyWarmupCard
                          warmup={ready}
                          heading="No warm-up yet"
                          text={`A few minutes of drills before ${warmupFor(readyItems, readyKey) || "the work"} makes a tweak less likely.`}
                          forText={warmupFor(readyItems, readyKey)}
                          minutes={warmupMinutes(ready, eid => exerciseById.get(eid))}
                          drills={readyMissing.length}
                          addTitle={routineAdd}
                          onAdd={() => addReady(ready.title, readyMissing, true)}
                          onToday={preset ? () => addReady(ready.title, readyMissing) : undefined}
                          onSee={() => setReadySheet(true)}
                          onHide={hideReady}
                        />
                      ) : gap ? (
                        <WarmupGapLine
                          line={gapLine(gap.missing)}
                          drills={gapDrills.length}
                          onAdd={() => addReady("Warm-up drills", gapDrills, true)}
                          onSee={() => setGapSheet(true)}
                          onHide={hideReady}
                        />
                      ) : null}
                    </View>
                  )}
                  {isFolded && header ? (
                    <FoldedSection
                      section={section}
                      summary={foldSummary(section)}
                      onOpen={() => toggleSection(section)}
                    />
                  ) : null}
                  {header && !isFolded && (
                    <View
                      className={`flex-row flex-wrap items-center gap-2 gap-y-2 pl-9 ${header === "accessory" ? "pb-4" : "pb-2"}`}
                    >
                      <SectionHeader
                        section={header as Section}
                        // An opened done section folds again from its header
                        onFold={
                          done.has(header as Section)
                            ? () => toggleSection(header as Section)
                            : undefined
                        }
                      />
                      {editable &&
                        isActive &&
                        // Only Warm-up plays: Play makes a section's rows timed, today and in the
                        // routine, with no way back, which would turn Main's rep exercises into seconds
                        header === "warmup" &&
                        // Last time's sets set the card's row count, so wait for them
                        historyReady &&
                        (timerSections[header as Section]?.steps.length ?? 0) > 0 &&
                        !warmupTimer.view && (
                          <RealButton
                            size="pillSm"
                            color={WARMUP_ORANGE}
                            icon="play"
                            title={`Play · ${playMinutes(timerSections[header as Section]!.steps, warmupTimer.breakSec)} min`}
                            accessibilityLabel={`Play ${SECTION_LABEL[header as Section] ?? header} as a timer`}
                            onPress={() => warmupTimer.startTimer(header as Section)}
                          />
                        )}
                      {__DEV__ && header === "warmup" && isActive && (
                        <RealButton
                          variant="neutral"
                          size="pillSm"
                          title="DEV ✓"
                          accessibilityLabel="Log every warm-up section set (dev only)"
                          onPress={confirmWarmupSection}
                        />
                      )}
                    </View>
                  )}
                  {!isFolded && (
                    <ExerciseCard
                      members={members}
                      state={state}
                      nextSet={nextSet}
                      prSets={prSets}
                      // A done card stays open until a set in another card is ticked (heldOpen); its
                      // confetti bursts in the gutter
                      collapsed={isCollapsed(id)}
                      askingSetId={askingSetId}
                      reserveHint={
                        reserveHintSet ? { setId: reserveHintSet, ref: reserveRef } : null
                      }
                      celebrate={celebrating.has(id)}
                      color={color}
                      ghostsByExercise={ghostsByExercise}
                      settingsByExercise={settingsByExercise}
                      bumpByExercise={bumpByWe}
                      heldByExercise={heldByWe}
                      stepByExercise={stepByWe}
                      planBannerByExercise={shownPlanBanners}
                      maxTestByExercise={maxTestByWe}
                      planIds={planIds}
                      bumpedByExercise={bumpedByWe}
                      guardLineByExercise={guardLineByWe}
                      lockLineByExercise={lockLineByWe}
                      targetLineByExercise={targetLineByWe}
                      lastByExercise={lastToCompare}
                      lastRestsByExercise={lastRestsByWe}
                      bandNames={bandNames}
                      bandsById={bandsById}
                      warmupByExercise={warmupByWe}
                      exerciseNames={exerciseNames}
                      editable={editable}
                      handlers={handlers}
                      onToggle={cardCallbacks.get(id)!.onToggle}
                      freshId={freshId}
                      activityClock={activityClock}
                      exerciseGroup={groupByCard.get(id)}
                      progressIds={progressIds}
                      drillSwapByExercise={drillSwapByWe}
                      skipHint={
                        members.some(m => m.id === skipHint.target?.weId) ? skipHint.target : null
                      }
                      onCelebrated={cardCallbacks.get(id)!.onCelebrated}
                    />
                  )}
                  {editable &&
                    !isFolded &&
                    members[0].section === "warmup" &&
                    cards[cardIndex + 1]?.[0].section !== "warmup" && (
                      <WarmupAddRow
                        onExercise={() =>
                          guard(() => {
                            pickSection.current = "warmup";
                            setPicking(true);
                          })
                        }
                        onReady={() => setReadySheet(true)}
                      />
                    )}
                  {mainAddHere && !isFolded && (
                    // Room before the Accessory line that follows
                    <View className="pb-6">
                      <AddExerciseRow
                        onPress={() =>
                          guard(() => {
                            pickSection.current = "main";
                            setPicking(true);
                          })
                        }
                      />
                    </View>
                  )}
                </Animated.View>
              );
            })}
            {/* Shown under a folded section too: a new exercise there unfolds it */}
            <Animated.View layout={GLIDE}>
              {editable && (
                <AddExerciseRow
                  onPress={() =>
                    guard(() => {
                      pickSection.current = bottomSection;
                      setPicking(true);
                    })
                  }
                />
              )}
            </Animated.View>

            <Animated.View layout={GLIDE} className="mt-6">
              <Field
                label="Session note"
                multiline
                defaultValue={workout.note ?? ""}
                onEndEditing={e =>
                  updateWorkout(workout.id, { note: e.nativeEvent.text.trim() || null })
                }
              />
            </Animated.View>
          </Animated.View>
        </Animated.ScrollView>
        {/* Paused: under the header, then pinned under the slim bar, over the list, which still scrolls */}
        {warmupTimer.view === "bar" && (
          <Animated.View
            className="absolute"
            style={[{ left: 16, right: 16 }, warmupBarStyle]}
            onLayout={e => setWarmupBarHeight(e.nativeEvent.layout.height)}
          >
            <WarmupBar
              {...warmupTimer}
              title={SECTION_LABEL[warmupTimer.section]}
              exerciseOf={id => exerciseById.get(id)}
            />
          </Animated.View>
        )}
      </KeyboardAvoidingView>

      {/* The status bar is see-through: without this, the list showed behind the clock and battery
        once the hero scrolled up. The slim bar covers it when pinned. */}
      <View
        pointerEvents="none"
        className="absolute top-0 left-0 right-0"
        style={{ height: insets.top, backgroundColor: color }}
      />
      <SlimBar
        visible={pinned}
        title={title}
        color={color}
        workout={workout}
        active={isActive}
        finished={workout.status === "finished"}
        done={progress.done}
        planned={progress.planned}
        onRest={startRestByHand}
        upNext={upNextText}
        restRef={pinned ? restRef : undefined}
      />

      <HintMark
        id="reserve"
        hint={reserveHint}
        title={HINTS.reserve.title}
        body={HINTS.reserve.body}
      />
      <HintMark id="rest" hint={restHint} title={HINTS.rest.title} body={HINTS.rest.body} />
      <HintMark
        id="readiness"
        hint={readinessHint}
        title={HINTS.readiness.title}
        body={HINTS.readiness.body}
      />

      {allDone && <FinishDock bottom={insets.bottom} onFinish={() => setConfirmingEnd(true)} />}
      {/* While the picker is open the toast goes inside its sheet, or the sheet would cover it */}
      {/* At the bottom, above the Finish button when it shows: the top holds the rest countdown */}
      {!picking && toastAt(insets.bottom + 12 + (allDone ? FINISH_DOCK_HEIGHT : 0))}

      <PopoverMenu
        visible={stepMenuFor !== null}
        onClose={() => setStepMenuFor(null)}
        items={(() => {
          const s = stepMenuFor && suggestionByWe.get(stepMenuFor.id);
          if (!stepMenuFor || s?.kind !== "step") return [];
          return s.steps.map(step => ({
            key: step.id,
            label: step.name,
            description: "Today and in the routine from now on.",
            icon: "arrow-up" as const,
            onPress: () => takeStep(stepMenuFor, step),
          }));
        })()}
      />
      <PopoverMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={[
          {
            key: "bodyweight",
            label:
              workout.bodyweightKg != null
                ? `Bodyweight · ${workout.bodyweightKg} kg`
                : "Bodyweight",
            description: "Change the bodyweight logged with this workout.",
            icon: "scale" as const,
            tint: MENU_TINT.cyan,
            onPress: () => setWeighing(true),
          },
          // A finished workout only gets Bodyweight
          ...(!isActive
            ? []
            : ([
                {
                  key: "pause",
                  ...(paused
                    ? {
                        label: "Resume workout",
                        description: "Starts the clock again where it stopped.",
                        icon: "play" as const,
                        tint: MENU_TINT.green,
                        onPress: resume,
                      }
                    : {
                        label: "Pause workout",
                        description: "Stops the clock. Resume when you're back.",
                        icon: "pause" as const,
                        tint: MENU_TINT.orange,
                        onPress: pause,
                      }),
                },
                {
                  key: "version",
                  label: "Workout version",
                  description: VERSIONS.find(v => v.value === version)!.rule,
                  icon: "filters",
                  tint: MENU_TINT.purple,
                  onPress: () => {},
                  control: (
                    <SlidingTabs
                      options={VERSIONS.map(v => ({ value: v.value, label: v.label }))}
                      value={version}
                      fontSize={14}
                      onChange={v => switchVersion(v)}
                    />
                  ),
                },
                {
                  key: "readiness",
                  label: "How ready are you?",
                  description: "Rate how ready you feel, or change your answer.",
                  icon: "battery",
                  tint: MENU_TINT.yellow,
                  onPress: () => setReadinessReopened(true),
                },
                {
                  key: "discard",
                  label: discardMenu.action,
                  description: discardMenu.hint,
                  icon: "trash",
                  tint: MENU_TINT.red,
                  destructive: true,
                  onPress: () => setConfirmingDiscard(true),
                },
              ] as PopoverMenuItem[])),
        ]}
      />

      {editing && editing.we.exercise.kind === "distance" && (
        <RunEditor
          title={editing.we.exercise.name}
          initial={editing.draft}
          onSave={draft =>
            !editing.setId && editing.ghostIndex != null
              ? savePlanned(editing.we, editing.ghostIndex, draft)
              : save(editing.we, draft, editing.setId)
          }
          onClose={() => setEditing(null)}
          onTagOrNote={
            editing.setId
              ? async draft => {
                  const setId = editing.setId!;
                  await save(editing.we, draft, setId);
                  setNotingSetId(setId);
                }
              : editing.ghostIndex != null
                ? async draft => {
                    // The row's edits are kept first, then its tags are picked for its ✓
                    const { we, ghostIndex } = editing;
                    await savePlanned(we, ghostIndex!, draft);
                    setNotingPlanned({ we, index: ghostIndex!, draft });
                  }
                : undefined
          }
          onDelete={editing.setId ? () => deleteEditing(editing.we, editing.setId!) : undefined}
        />
      )}
      {editing && editing.we.exercise.kind !== "distance" && (
        <SetEditor
          title={editing.step?.name ?? editing.we.exercise.name}
          // A timed row is a hold whatever its exercise: a reps drill on the timer edits seconds
          kind={rowKind(
            (editing.step?.kind ?? editing.we.exercise.kind) as ExerciseKind,
            editing.we.timed
          )}
          perSide={editing.we.exercise.perSide}
          loadStyle={(editing.step?.loadStyle ?? editing.we.exercise.loadStyle) as LoadStyle}
          onBar={usesBar(
            editing.we.exercise.loadStyle as LoadStyle,
            exerciseInfo(editing.we.exercise).equipment
          )}
          targetMin={editing.we.targetMin}
          targetMax={editing.we.targetMax}
          timed={editing.we.timed}
          initial={editing.draft}
          settings={settingsByWe.get(editing.we.id)?.settings}
          // A logged set starts from its own settings: one from before they existed stays empty
          startSettings={
            editing.setId
              ? (editing.draft?.settings ?? {})
              : (editing.draft?.settings ?? stripValues(editing.we) ?? undefined)
          }
          bands={activeBands}
          bandNames={bandNames}
          // A warm-up from a row not logged yet is logged, so a row for set 1 comes in under it
          onSave={async draft => {
            const { we, setId, ghostIndex, draft: before } = editing;
            if (editing.warmupIndex != null) return saveWarmupEdit(we, editing.warmupIndex, draft);
            const planned = !setId && ghostIndex != null && !draft.warmup;
            if (planned) await savePlanned(we, ghostIndex, draft);
            else await save(we, draft, setId);
            // A logged set's how it felt and note, picked in the editor, replace its own
            const felt = (p: SetDraft["pending"]) =>
              p &&
              JSON.stringify([
                parseSetTags(p.tags).tags.filter(t => !isStyleTag(t)),
                p.pain ?? [],
                p.note.trim(),
              ]);
            if (setId && draft.pending && felt(draft.pending) !== felt(before?.pending)) {
              const tags = parseSetTags(tagsOnConfirm(draft.pending.tags, draft.style));
              updateSetNote(
                { id: setId, workoutExerciseId: we.id },
                { ...tags, pain: draft.pending.pain ?? [] },
                draft.pending.note
              );
              reload();
            }
            offerFill(we, before, draft, planned ? { ghostIndex } : setId ? { setId } : "new");
          }}
          // The next planned row can be logged right here, like its ✓; its tags and note go with
          // it. A later row only saves its plan: logging adds the next set, so set 3's values
          // would land as set 1 (the ✓ shows on the next row only, too)
          onLog={
            !editing.setId &&
            editing.ghostIndex != null &&
            editing.ghostIndex === editing.we.sets.filter(s => !s.warmup).length &&
            editing.warmupIndex == null
              ? async draft => {
                  const { we, draft: before } = editing;
                  await save(we, { ...draft, pending: draft.pending ?? before?.pending });
                  offerFill(we, before, draft, "new");
                }
              : undefined
          }
          logRests={draft => !!restAfterLog(editing.we, draft)}
          onClose={() => setEditing(null)}
          onAddBands={() => setAddingBands(true)}
          // The Warm-up section is warm-up already: no W sets inside it
          canWarmup={editing.we.section !== "warmup" && canWarmupAt(editing.we.sets, editing.setId)}
          loadStepKg={loadStepFor(
            editing.we.exercise.loadStepKg,
            libraryLoadStep(editing.we.exerciseId)
          )}
          onLoadStep={n => setExerciseStep(editing.we.exerciseId, { loadStepKg: n }).then(reload)}
          timeStepSec={timeStepFor(
            editing.we.exercise.timeStepSec,
            editing.draft?.segments[0]?.seconds ?? editing.we.targetMin
          )}
          onTimeStep={n => setExerciseStep(editing.we.exerciseId, { timeStepSec: n }).then(reload)}
          onDelete={
            editing.warmupIndex != null
              ? () => saveWarmupEdit(editing.we, editing.warmupIndex!, null)
              : editing.setId
                ? () => deleteEditing(editing.we, editing.setId!)
                : undefined
          }
          // A logged work set: its reps-in-reserve answer under How it felt, as in the tag sheet
          reserve={(() => {
            const set = editing.setId
              ? editing.we.sets.find(x => x.id === editing.setId)
              : undefined;
            const kind = rowKind(editing.we.exercise.kind, editing.we.timed);
            if (!set || !asksReserve(set, kind, editing.we.section, editing.we.timed))
              return undefined;
            return {
              kind,
              held: kind === "time" ? heldSeconds(toDraft(set).segments) : 0,
              value: set.reserve ?? null,
              onChange: (v: number | null) => {
                setSetReserve(set.id, v);
                reload();
              },
            };
          })()}
        />
      )}

      {gapSheet && gap && (
        <WarmupGapSheet
          line={gapLine(gap.missing)}
          drills={gapDrills}
          byId={exerciseById}
          addTitle={routineAdd}
          onAdd={() => {
            setGapSheet(false);
            addReady("Warm-up drills", gapDrills, true);
          }}
          onClose={() => setGapSheet(false)}
        />
      )}
      {readySheet && (
        <ReadyWarmupSheet
          initial={sheetStart(readyKey, readyIn)}
          suggested={readyKey}
          reason={suggestReason(readyItems, readyKey, "workout")}
          exercises={exercises}
          haveIds={detail.exercises.map(we => we.exerciseId)}
          onAdd={(key, drills) => {
            setReadySheet(false);
            addReady(readyWarmup(key).title, drills);
          }}
          onClose={() => setReadySheet(false)}
        />
      )}
      {welcomeBack &&
        (() => {
          const rows = detail.exercises.map(we => ({
            id: we.id,
            name: we.exercise.name,
            pattern: we.exercise.pattern,
            section: we.section,
            status: we.status,
            plannedSets: we.plannedSets,
            sets: we.sets,
            guardrail: null,
          }));
          const left = leftToDo(rows);
          const key = pickWarmup(left);
          const drillsFor = (size: RewarmSize) =>
            rewarmDrills(key, size, exerciseById).map(d => ({
              exerciseId: d.exerciseId,
              name: exerciseById.get(d.exerciseId)?.name ?? "",
              target: drillTarget(d, exerciseById.get(d.exerciseId)),
            }));
          const close = () => setWelcomeBack(null);
          return (
            <WelcomeBackSheet
              pauseMs={welcomeBack.pauseMs}
              left={left}
              pick={rewarmPick(welcomeBack.pauseMs, left)}
              drillsFor={drillsFor}
              spots={welcomeBack.spots}
              readiness={workout.resumeReadiness}
              onReadiness={value => {
                // Wrecked or Tired: the light version for what is left, scrolled into view
                if (value <= 2 && version === "full") {
                  setLightOffer(value);
                  scrollToOffer.current = true;
                }
                updateWorkout(workout.id, { resumeReadiness: value }).then(() => {
                  reload();
                  reloadWorkoutStatus();
                });
              }}
              onAdd={size => {
                close();
                const drills = rewarmDrills(key, size, exerciseById);
                if (!drills.length) return;
                const snapshot = snapshotSession(workout.id);
                addRewarmDrills(
                  workout.id,
                  drills.map(d => ({
                    exerciseId: d.exerciseId,
                    target: drillSeconds(
                      d.target,
                      exerciseById.get(d.exerciseId)?.kind ?? "reps",
                      exerciseById.get(d.exerciseId)?.perSide
                    ),
                  }))
                );
                reload();
                setToast({
                  id: toastId.current++,
                  title: "Re-warm added",
                  detail: "Tap Undo to take it out",
                  ms: UNDO_MS,
                  action: {
                    label: "Undo",
                    onPress: () => {
                      restoreSession(snapshot);
                      reload();
                      setToast({
                        id: toastId.current++,
                        title: "Undone",
                        detail: "Re-warm is out",
                      });
                    },
                  },
                });
              }}
              onFinish={() => {
                close();
                setConfirmingEnd(true);
              }}
              onClose={close}
            />
          );
        })()}
      {askSkip && (
        <AskSheet title="Skip the warm-up?" body={askSkip.body} onCancel={() => setAskSkip(null)}>
          <RealButton
            variant="danger"
            icon="skip"
            title="Skip warm-up"
            onPress={() => {
              const { actionId } = askSkip;
              setAskSkip(null);
              guard(() => {
                skipSpotWarmup(workout.id, actionId);
                reload();
              });
            }}
          />
          <RealButton variant="neutral" title="Cancel" onPress={() => setAskSkip(null)} />
        </AskSheet>
      )}
      {askChange && (
        <AskSheet
          title="This workout is finished"
          body="Change it anyway? Your edits are saved into the finished workout."
          onCancel={() => setAskChange(null)}
        >
          <RealButton
            icon="unlock"
            title="Change it"
            onPress={() => {
              const action = askChange;
              setAskChange(null);
              setUnlocked(true);
              action();
            }}
          />
          <RealButton variant="neutral" title="Cancel" onPress={() => setAskChange(null)} />
        </AskSheet>
      )}

      {notingPlanned && (
        <SetNoteSheet
          title={notingPlanned.we.exercise.name}
          perSide={notingPlanned.we.exercise.perSide}
          onBar={usesBar(
            notingPlanned.we.exercise.loadStyle as LoadStyle,
            exerciseInfo(notingPlanned.we.exercise).equipment
          )}
          subtitle={formatSet(
            notingPlanned.draft.segments,
            notingPlanned.we.exercise.kind as ExerciseKind,
            notingPlanned.we.exercise.loadStyle as LoadStyle,
            bandNames
          )}
          // The editor's style chips win over the ones picked here before, as on ✓
          initialTags={tagsOnConfirm(notingPlanned.draft.pending?.tags, notingPlanned.draft.style)}
          initialPain={notingPlanned.draft.pending?.pain ?? []}
          initialNote={notingPlanned.draft.pending?.note ?? null}
          onClose={() => setNotingPlanned(null)}
          onSave={async (tags, note) => {
            const { we, index, draft } = notingPlanned;
            setNotingPlanned(null);
            await setSessionPlannedDraft(we, index, {
              ...draft,
              style: tags.tags.filter(isStyleTag),
              pending: {
                tags: serializeSetTags(tags),
                note,
                pain: tags.tags.includes("pain") ? tags.pain : [],
              },
            });
            reload();
          }}
        />
      )}

      {noting && (
        <SetNoteSheet
          title={noting.we.exercise.name}
          perSide={noting.we.exercise.perSide}
          onBar={usesBar(
            noting.we.exercise.loadStyle as LoadStyle,
            exerciseInfo(noting.we.exercise).equipment
          )}
          subtitle={formatSet(
            toDraft(noting.set).segments,
            noting.we.exercise.kind as ExerciseKind,
            noting.we.exercise.loadStyle as LoadStyle,
            bandNames
          )}
          initialTags={noting.set.tags}
          initialPain={noting.set.pain}
          initialNote={noting.set.note}
          reserve={(() => {
            const kind = rowKind(noting.we.exercise.kind, noting.we.timed);
            if (!asksReserve(noting.set, kind, noting.we.section, noting.we.timed)) return null;
            const held = kind === "time" ? heldSeconds(toDraft(noting.set).segments) : 0;
            return { kind, held, value: noting.set.reserve ?? null };
          })()}
          onClose={() => setNotingSetId(null)}
          onSave={(tags, note, reserve) => {
            updateSetNote(noting.set, tags, note);
            if (reserve !== (noting.set.reserve ?? null)) setSetReserve(noting.set.id, reserve);
            setNotingSetId(null);
            reload();
          }}
        />
      )}

      {restEdit && (
        <SetRestSheet
          number={restEdit.number}
          restSec={restEdit.restSec}
          onClose={() => setRestEdit(null)}
          onSave={restSec => {
            setSetRest(restEdit.id, restSec);
            setRestEdit(null);
            reload();
          }}
        />
      )}

      {weighing && (
        <BodyweightSheet
          initial={workout.bodyweightKg}
          onClose={() => setWeighing(false)}
          onSave={async kg => {
            await updateWorkoutBodyweight(detail, kg);
            setWeighing(false);
            reload();
          }}
        />
      )}

      {infoFor && (
        <ExerciseInfoSheet
          exercise={infoFor}
          all={exercises}
          color={color}
          onClose={() => setInfoFor(null)}
        />
      )}

      {progressWe && (
        <ExerciseProgressSheet
          we={progressWe}
          today={todayByWe.get(progressWe.id)!}
          color={color}
          onClose={() => setProgressFor(null)}
        />
      )}

      {aimOpen && <RpeAimSheet onClose={() => setAimOpen(false)} />}

      {planSheetFor && (
        <TendonPlanSheet
          exercise={planSheetFor.exercise}
          plan={plans.get(planSheetFor.exerciseId)}
          startLoadKg={offerStartKg(planSheetFor.sets, ghostsByExercise.get(planSheetFor.id) ?? [])}
          defaultStepKg={
            planSheetFor.exercise.loadStepKg ?? libraryLoadStep(planSheetFor.exerciseId) ?? 1
          }
          history={[
            ...(prHistory ?? []).filter(s => s.exerciseId === planSheetFor.exerciseId),
            ...asProgress(
              todayByWe.get(planSheetFor.id)!,
              planSheetFor.exerciseId,
              todayByWe.get(planSheetFor.id)!.logged
            ),
          ]}
          bands={bandInfoById}
          bodyweightKg={workout.bodyweightKg}
          targetMin={planSheetFor.targetMin}
          card={
            isActive
              ? {
                  weId: planSheetFor.id,
                  sets: planSheetFor.sets,
                  rowCount: ghostsByExercise.get(planSheetFor.id)?.length ?? 0,
                }
              : undefined
          }
          onClose={() => setPlanSheetFor(null)}
          onSaved={() => {
            setPlanSheetFor(null);
            reloadPlans();
          }}
          onTested={index => {
            setPlanSeen({
              ...planHere,
              testing: new Map(planHere.testing).set(planSheetFor.exerciseId, index),
            });
            setPlanSheetFor(null);
            reload();
          }}
        />
      )}

      {skipWhy && (
        <SkipSetSheet
          onClose={() => setSkipWhy(null)}
          onSave={skip => {
            setSkippedSetReason(skipWhy, skip);
            setSkipWhy(null);
            reload();
          }}
          onUnwell={u => {
            // The set stays a plain skip; the feeling goes to the Body log
            saveUnwell(u);
            setSkipWhy(null);
            unwell.saved(u);
            // The offer sits above the cards: scroll to it now if it shows, else once it does
            if (offerTop.current != null && lightOptions.some(o => o.example))
              scrollOfferIntoView(offerTop.current);
            else scrollToOffer.current = true;
          }}
        />
      )}

      {menuFor && (
        <ExerciseMenuSheet
          we={menuFor}
          exercises={exercises}
          todaySpots={todaySpots(detail.exercises)}
          onClose={() => {
            if (moved.current) {
              offerUndo(`Moved ${menuFor.exercise.name}`, menuFor.exercise.name);
              scrollToCard(menuFor.id);
            }
            setMenuFor(null);
          }}
          onChangeStep={exercise => {
            // Done sets stay on this card; the rest continue on the new step's card after it
            changeSessionExercise(menuFor.id, exercise.id);
            setMenuFor(null);
            reload();
            offerUndo(`Switched to ${exercise.name}`, menuFor.exercise.name);
          }}
          onSwap={
            editable
              ? () => {
                  setSwapping({ we: menuFor, picked: null });
                  setMenuFor(null);
                }
              : undefined
          }
          onAddWarmup={
            // Before its first working set, in a running workout, for reps or holds
            isActive &&
            menuFor.section !== "warmup" &&
            menuFor.exercise.kind !== "distance" &&
            !menuFor.sets.some(s => !s.warmup)
              ? () => {
                  setAddWarmupFor(menuFor);
                  setMenuFor(null);
                }
              : undefined
          }
          onSkip={(note, skip) => {
            skipSessionExercise(menuFor.id, note, skip);
            setMenuFor(null);
            reload();
            offerUndo(`Skipped ${menuFor.exercise.name}`, menuFor.exercise.name);
          }}
          nextKg={nextRowKg(menuFor, ghostsByExercise.get(menuFor.id) ?? [])}
          kgStep={menuFor.exercise.loadStepKg ?? libraryLoadStep(menuFor.exerciseId) ?? 1}
          sets={
            menuFor.supersetGroup != null
              ? null
              : Math.max(
                  ghostsByExercise.get(menuFor.id)?.length ?? 0,
                  menuFor.sets.filter(s => !s.warmup).length
                )
          }
          rest={
            restTarget && restTarget.section !== "warmup"
              ? {
                  restSec: restTarget.restSec,
                  superset: menuFor.supersetGroup != null,
                  inRoutine: restInRoutine,
                }
              : null
          }
          goalInRoutine={goalInRoutine}
          onPlan={async (plan, alsoRoutine) => {
            await applyPlan(menuFor, plan, alsoRoutine);
            setMenuFor(null);
            reload();
            // Undo puts this workout back; what was saved to the routine stays there
            offerUndo(`Changed plan · ${menuFor.exercise.name}`, menuFor.exercise.name);
          }}
          kgGoal={
            // A slow kg climb (the tendon plan), for a running workout's reps and holds
            isActive &&
            menuFor.section !== "warmup" &&
            (menuFor.exercise.kind === "reps" || menuFor.exercise.kind === "time")
              ? { text: planLine(plans.get(menuFor.exerciseId), menuFor.exercise.loadStyle) }
              : undefined
          }
          onKgGoal={async plan => {
            await applyPlan(menuFor, plan, false);
            menuSnapshot.current = null;
            setMenuFor(null);
            await reload();
            setPlanSheetFor(menuFor);
          }}
          order={cards
            .filter(c => c[0].section === menuFor.section)
            .map(c => ({
              ids: c.map(m => m.id),
              name: c.map(m => m.exercise.name).join(" + "),
            }))}
          onMove={direction => {
            saveSessionLayout(moveCard(detail.exercises, menuFor.id, direction));
            moved.current = true;
            reload();
          }}
          onMoveSection={async section => {
            // To the end of that section, out of its superset; into Warm-up without rest
            saveSessionLayout(moveToSection(detail.exercises, [menuFor.id], section));
            moved.current = false;
            setMenuFor(null);
            // The scroll reads the card's new place, so it waits for the reload
            await reload();
            offerUndo(
              `Moved ${menuFor.exercise.name} to ${SECTION_LABEL[section]}`,
              menuFor.exercise.name
            );
            scrollToCard(menuFor.id, true);
          }}
          superset={
            menuFor.supersetGroup
              ? {
                  letter: menuFor.supersetGroup,
                  size: detail.exercises.filter(
                    e => e.supersetGroup === menuFor.supersetGroup && e.section === menuFor.section
                  ).length,
                }
              : null
          }
          joinName={
            cardAbove(detail.exercises, menuFor.id)
              ?.map(e => e.exercise.name)
              .join(" + ") ?? null
          }
          onSuperset={action => {
            saveSessionLayout(
              action === "takeOut"
                ? takeOutOfSuperset(detail.exercises, menuFor.id)
                : action === "split"
                  ? ungroup(
                      detail.exercises.filter(e => e.section === menuFor.section),
                      menuFor.supersetGroup!
                    )
                  : joinCardAbove(detail.exercises, menuFor.id)
            );
            setMenuFor(null);
            reload();
            const name = menuFor.exercise.name;
            offerUndo(
              action === "takeOut"
                ? `Took ${name} out of ${menuFor.supersetGroup}`
                : action === "split"
                  ? `Split superset ${menuFor.supersetGroup}`
                  : `Put ${name} in a superset`,
              name
            );
          }}
          onNote={async note => {
            await updateSessionExerciseNote(menuFor.id, note);
            setMenuFor(null);
            reload();
            offerUndo(`Changed note · ${menuFor.exercise.name}`, menuFor.exercise.name);
          }}
          onRemove={() => {
            removeSessionExercise(menuFor.id);
            setMenuFor(null);
            reload();
            offerUndo(`Removed ${menuFor.exercise.name}`, menuFor.exercise.name);
          }}
          warmups={(() => {
            // The live row, so the switch moves when it's flipped
            const ex =
              detail.exercises.find(e => e.id === menuFor.id)?.exercise ?? menuFor.exercise;
            const fits = !ex.warmups || warmupByWe.has(menuFor.id) || ex.loadStyle === "external";
            return fits ? ex.warmups : null;
          })()}
          onWarmups={on => {
            setExerciseWarmups(menuFor.exerciseId, on).then(reload);
          }}
        />
      )}

      {addWarmupFor &&
        (() => {
          const we = addWarmupFor;
          const steps = warmupStepsOf(we);
          const context = {
            input: warmupInputOf(we),
            kind: we.exercise.kind === "time" ? ("time" as const) : ("reps" as const),
            perSide: we.exercise.perSide,
            targetMin: we.targetMin,
          };
          return (
            <AddWarmupSheet
              name={we.exercise.name}
              context={context}
              steps={steps}
              currentStepId={warmupStep(we.exercise, steps)?.id ?? null}
              loadStyle={we.exercise.loadStyle as LoadStyle}
              bands={bands.filter(b => !b.archived)}
              bandNames={bandNames}
              onAddBands={() => setAddingBands(true)}
              onClose={() => setAddWarmupFor(null)}
              onAdd={(sets, stepId) =>
                guard(() => {
                  setAddWarmupFor(null);
                  // Warm-up sets already logged keep their place at the front of the plan
                  const done = we.sets.filter(s => s.warmup).length;
                  const old = parseWarmupPlan(we.warmupPlan) ?? [];
                  const head = Array.from({ length: done }, (_, i) => old[i] ?? sets[0]);
                  setWarmupPlan(we.id, [...head, ...sets]);
                  // The box does step sets as the exercise's saved warm-up step
                  if (stepId) setExerciseWarmupStep(we.exerciseId, stepId).then(reload);
                  else reload();
                })
              }
            />
          );
        })()}

      {warmupStepFor && warmupByWe.get(warmupStepFor.id)?.step && (
        <WarmupStepSheet
          name={warmupStepFor.exercise.name}
          current={warmupByWe.get(warmupStepFor.id)!.step!.exercise.id}
          choices={warmupByWe.get(warmupStepFor.id)!.step!.choices}
          onClose={() => setWarmupStepFor(null)}
          onPick={step => {
            const { exerciseId } = warmupStepFor;
            setWarmupStepFor(null);
            setExerciseWarmupStep(exerciseId, step.id).then(reload);
          }}
        />
      )}

      {warmupMenu && (
        <WarmupMenuSheet
          name={warmupMenu.exercise.name}
          planned={warmupByWe.get(warmupMenu.id)?.kind === "planned"}
          onClose={() => setWarmupMenu(null)}
          onNotToday={() => {
            setWarmupPlan(warmupMenu.id, []);
            setWarmupMenu(null);
            reload();
          }}
          onTurnOff={() => {
            const { exerciseId, exercise } = warmupMenu;
            setWarmupMenu(null);
            setExerciseWarmups(exerciseId, false).then(reload);
            setToast({
              id: toastId.current++,
              title: `Warm-ups off · ${exercise.name}`,
              detail: "Turn on again from its ⋯ menu",
              ms: UNDO_MS,
              action: {
                label: "Undo",
                onPress: () => {
                  setExerciseWarmups(exerciseId, true).then(reload);
                  setToast({
                    id: toastId.current++,
                    title: "Undone",
                    detail: `Warm-ups are back for ${exercise.name}`,
                  });
                },
              },
            });
          }}
        />
      )}

      {overriding && overridePast && (
        <OverrideSheet
          warning={overriding}
          past={overridePast}
          onFix={() => {
            setOverriding(null);
            fixNow(overriding);
          }}
          // The override is recorded: the card goes once the warnings reload
          onAnyway={() => {
            setOverriding(null);
            guardrails.reload();
          }}
          onClose={() => setOverriding(null)}
        />
      )}
      <Sheet visible={addingBands} onClose={() => setAddingBands(false)}>
        <EquipmentForm
          onCancel={() => setAddingBands(false)}
          onSave={async input => {
            await createEquipment(input, Math.max(-1, ...bands.map(b => b.position)) + 1);
            setBands(await loadEquipment());
            setAddingBands(false);
          }}
        />
      </Sheet>

      <Sheet
        visible={picking}
        onClose={() => {
          setCreatingName(null);
          closePicker();
        }}
        // Back on the form steps through its pages, then returns to the picker
        stepBack={() =>
          creatingName !== null
            ? (formBack.current?.() ?? false) || (setCreatingName(null), true)
            : (pickerBack.current?.() ?? false)
        }
        tall
        // The picker and the form each scroll themselves
        fill
        front={toastAt()}
      >
        {creatingName !== null ? (
          <ExerciseForm
            initialName={creatingName}
            backRef={formBack}
            onCancel={() => setCreatingName(null)}
            onSave={async (input, image) => {
              const created = await createExercise(input, image);
              setCreatingName(null);
              setExercises(await loadExercises());
              // Joins addedNames: the toast when the picker closes names it with the rest
              await addPicked(created);
            }}
          />
        ) : (
          <ExercisePicker
            backRef={pickerBack}
            exercises={exercises}
            addedIds={detail.exercises.map(x => x.exerciseId)}
            allowRepeat
            header={
              <StepRow
                label="Sets for each"
                text={String(setsEach)}
                empty={false}
                onStep={dir => setSetsEach(n => Math.min(10, Math.max(1, n + dir)))}
                canLess={setsEach > 1}
                canMore={setsEach < 10}
              />
            }
            // "banded pull up": the base exercise with a band on every set, or a style on its rows
            addWith={{
              styles: true,
              bands,
              onAdd: (e, preset) => addPicked(e, preset),
            }}
            onToggle={async (e, adding) => {
              if (adding) {
                await addPicked(e);
                return;
              }
              // The newest copy goes; logged sets would go with it, so those ask first
              const latest = detail.exercises.filter(x => x.exerciseId === e.id).at(-1);
              if (!latest) return;
              const drop = () => {
                removeSessionExercise(latest.id);
                // Taken back out before the picker closed: not in its toast
                const i = addedNames.current.lastIndexOf(e.name);
                if (i >= 0) addedNames.current.splice(i, 1);
                reload();
              };
              if (!latest.sets.length) return drop();
              Alert.alert(
                `Remove ${e.name}?`,
                `Its ${latest.sets.length} logged ${latest.sets.length === 1 ? "set is" : "sets are"} deleted too.`,
                [
                  { text: "Cancel", style: "cancel" },
                  { text: "Remove", style: "destructive", onPress: drop },
                ]
              );
            }}
            onCreate={setCreatingName}
          />
        )}
      </Sheet>

      <Sheet
        visible={!!swapping && !swapping.picked}
        onClose={() => {
          setSwapCreatingName(null);
          setSwapping(null);
        }}
        // Back on the form steps through its pages, then returns to the picker
        stepBack={() =>
          swapCreatingName !== null
            ? (formBack.current?.() ?? false) || (setSwapCreatingName(null), true)
            : (pickerBack.current?.() ?? false)
        }
        tall
        // The picker and the form each scroll themselves
        fill
      >
        {swapping &&
          (swapCreatingName !== null ? (
            <ExerciseForm
              initialName={swapCreatingName}
              backRef={formBack}
              onCancel={() => setSwapCreatingName(null)}
              onSave={async (input, image) => {
                const created = await createExercise(input, image);
                setSwapCreatingName(null);
                setExercises(await loadExercises());
                // As a pick: the sheet that asks how many sets to swap opens next
                setSwapping(s => s && { ...s, picked: created });
              }}
            />
          ) : (
            <ExercisePicker
              backRef={pickerBack}
              exercises={exercises}
              addedIds={[]}
              header={
                <P className="text-xl" fontFamily="Rubik-SemiBold" numberOfLines={2}>
                  Swap {swapping.we.exercise.name} for…
                </P>
              }
              suggested={swapSuggested}
              // One pick: it opens how many sets to swap
              onToggle={(e, adding) => adding && setSwapping(s => s && { ...s, picked: e })}
              onCreate={setSwapCreatingName}
            />
          ))}
      </Sheet>
      {swapWe && swapping?.picked && (
        <SwapSetsSheet
          picked={swapping.picked.name}
          original={swapWe.exercise.name}
          done={swapDone}
          left={swapLeft}
          onClose={() => setSwapping(null)}
          onSwap={sets => {
            const picked = swapping.picked!;
            swapSessionExercise(swapWe.id, {
              exerciseId: picked.id,
              kind: picked.kind as ExerciseKind,
              sets,
              left: swapLeft,
            });
            setSwapping(null);
            reload();
            offerUndo(
              `Swapped ${sets} ${sets === 1 ? "set" : "sets"}`,
              swapWe.exercise.name,
              picked.name
            );
          }}
        />
      )}

      {confirmingDiscard && (
        <DiscardWorkoutSheet
          setCount={setCount}
          onCancel={() => setConfirmingDiscard(false)}
          onDiscard={discard}
        />
      )}

      {confirmingEnd && (
        <EndWorkoutSheet
          detail={detail}
          onCancel={() => setConfirmingEnd(false)}
          onEnd={() => {
            setConfirmingEnd(false);
            endNow();
          }}
        />
      )}

      {easeOff && isActive && !stopPain && (
        <EaseOffSheet
          ease={easeOff}
          onEase={choice => easeOffNow(easeOff, choice)}
          onKeepGoing={() => setEaseOff(null)}
        />
      )}

      {stopPain && isActive && (
        <StopTrainingSheet
          pain={stopPain}
          onEnd={() => {
            setStopPain(null);
            endNow();
          }}
          onKeepGoing={() => setStopPain(null)}
        />
      )}

      {finishing && (
        <FinishPage
          detail={detail}
          title={title}
          color={color}
          lastByWe={lastToCompare}
          bandNames={bandNames}
          library={exerciseById}
          celebrate={finishing === "ended"}
          onDone={saved => {
            setFinishing(null);
            reload();
            // Ticked template changes saved on the way out: confirm what changed
            if (saved)
              setToast({
                id: toastId.current++,
                icon: "✓",
                title: `${title} updated`,
                detail: saved,
                ms: 3000,
              });
          }}
        />
      )}
      {warmupTimer.view === "full" && (
        <WarmupPlayer
          {...warmupTimer}
          title={SECTION_LABEL[warmupTimer.section]}
          nextSection={timerNext}
          allExercises={exercises}
          onFinishWorkout={() => {
            warmupTimer.closeDone();
            setConfirmingEnd(true);
          }}
          exerciseOf={id => exerciseById.get(id)}
        />
      )}
    </View>
  );
};

/** A tendon plan step taken in this workout: its old kg and the work sets logged before it */
type PlanStepHere = { fromKg: number; done: number };

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [comeBack, setComeBack] = useState<ComeBack | null>(null);

  const { reloadWorkoutStatus } = useEvent();
  // The context hands out a new function on each render; the focus effect shouldn't re-run for it
  const reloadStatus = useRef(reloadWorkoutStatus);
  reloadStatus.current = reloadWorkoutStatus;

  const reload = useCallback(async () => {
    setDetail(await loadSession(id));
  }, [id]);
  /** Last time's sets, bands and exercises, loaded with the session on the first open */
  const [preload, setPreload] = useState<Preload | null>(null);
  const preloading = useRef<string | null>(null);

  // Made by "Log workout" on a past day: leaving with nothing filled in leaves no workout behind
  const { log } = useLocalSearchParams<{ log?: string }>();
  useEffect(() => {
    if (log !== "1") return;
    return () => {
      if (deleteIfEmpty(id)) reloadStatus.current();
    };
  }, [id, log]);

  // Opening a paused workout resumes it, so no set is ever logged on a stopped clock
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const session = await loadSession(id);
        // The first open loads what the cards' first draw needs along with the session
        if (session && preloading.current !== id) {
          preloading.current = id;
          setPreload(await preloadFor(session));
        }
        const closed =
          session?.workout.status === "active" ? await resumeWorkout(session.workout) : null;
        if (closed != null) {
          setDetail(await loadSession(id));
          reloadStatus.current();
          // After a long pause the screen shows the welcome-back sheet
          if (closed >= LONG_PAUSE_MS) setComeBack({ ms: closed, at: Date.now() });
        } else setDetail(session);
      })();
    }, [id])
  );

  if (!detail) return <View className="flex-1 bg-background" />;
  return (
    <Loaded
      detail={detail}
      reload={reload}
      comeBack={comeBack}
      onComeBackSeen={() => setComeBack(null)}
      initial={preload}
    />
  );
}
