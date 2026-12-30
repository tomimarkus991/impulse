import { Icon } from "../ui/Icon";
import React, { Fragment, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  useReducedMotion,
  withDelay,
  withRepeat,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SettingsStrip } from "./SettingsStrip";
import { SkipHintCaption } from "./SkipHintCaption";
import type { HintRef } from "../hints/hintController";
import { NextBox } from "./NextBox";
import {
  lastTimeText,
  settingRank,
  valueText,
  type ExerciseSetting,
  type SetSettings,
} from "../../workout/settings";

// The card's height glides between open and collapsed while its content cross-fades
const CARD_GLIDE = LinearTransition.duration(450).easing(Easing.inOut(Easing.cubic));

/**
 * Set rows swipe left only, and only after a clearly sideways drag: the row used to take a scroll
 * that drifted 10 px sideways (the library default) and the list stopped following the finger.
 * A swipe to the right never starts, since rows have nothing on their left.
 */
const SWIPE = {
  friction: 2,
  rightThreshold: 40,
  overshootRight: false,
  dragOffsetFromRight: -30,
  dragOffsetFromLeft: 10000,
} as const;
/** The swipe-to-skip hint's peek: it starts once the row has settled, then holds Skip in view ~1 s */
const PEEK_DELAY_MS = 600;
const PEEK_HOLD_MS = 1300;
import type { ExerciseKind, LoadStyle, SelectEquipment } from "../../db/types";
import type { SessionExercise } from "../../db/workoutSession";
import { toDraft } from "../../db/workoutSession";
import { formatSet, splitLeadingReps, splitSideReps, splitSideTime } from "../../workout/formatSet";
import { formatSeconds, formatTarget } from "../../workout/formatTarget";
import { goalBar, goalText, nextSetGoal } from "../../workout/goalBar";
import {
  maxTestTarget,
  nextSetTarget,
  planRange,
  warmupTarget,
  workRowOf,
} from "../../workout/nextTarget";
import { parsePlannedDrafts } from "../../workout/plannedDrafts";
import type { CardGroup } from "../../workout/groupRuns";
import { skipLabel, type SkipLabel } from "../../workout/pain";
import type { SkipHintTarget } from "../../workout/skipHint";
import {
  EMPTY_TAGS,
  isStyleTag,
  parseSetTags,
  type SetTags,
  tagLabels,
  withStyle,
} from "../../workout/setTags";
import { confirmDraft } from "../../workout/setBlocks";
import { missedTargetText } from "../../workout/missedTarget";
import {
  laneColor,
  roundAdds,
  roundCount,
  roundLabel,
  roundRemovals,
  type LaneColor,
} from "../../workout/supersetLanes";
import { SetPop } from "../achievements/SetPop";
import {
  CardRow,
  CardState,
  exerciseRows,
  nextRow,
  summaryLine,
  supersetOrder,
} from "../../workout/sessionFlow";
import { goalTop, type BumpKind } from "../../workout/progression";
import type { SetDraft } from "../../workout/types";
import type { WarmupBox } from "../../workout/warmup";
import {
  compareRest,
  compareSet,
  compareSides,
  kgDropText,
  restsBefore,
  sameStyle,
  type Trend,
} from "../../workout/vsLast";
import { routineCounts } from "../../workout/guardrails/storeHelpers";
import { GuardrailLine } from "../guardrails/GuardrailLine";
import { P } from "../P";
import { GREEN, trendStyle } from "../ui/trend";
import { TimeStepper } from "./TimeStepper";
import { StepStrip, type StepStripData } from "./StepStrip";
import { TendonPlanBanner } from "./TendonPlanBanner";
import type { PlanBanner } from "../../workout/loadPlan";
import type { PrKind } from "../../workout/progress/records";
import { Lip } from "../ui/Lip";
import { LivingFace } from "../ui/LivingFace";
import { cardLift, RealButton } from "../ui/RealButton";
import { ActivityPanel, ACTIVITY_GREEN, GoingLabel } from "./ActivityPanel";
import { BandChip } from "./BandChip";
import { type DrillSwap, DrillSwapLine } from "./DrillSwapLine";
import { isActivity, type ActivityClock } from "../../workout/activityClock";
import { Confetti } from "./Confetti";
import { ReserveChips } from "./ReserveChips";
import { asksReserve, heldSeconds, RESERVE_COLORS, reserveLabel } from "../../workout/reserve";
import { rowKind } from "../../workout/timedRows";
import { cardPropsEqual } from "../../workout/cardPropsEqual";

export type CardHandlers = {
  /** ✓ on an unconfirmed row: the ghost, or the target when there is no history */
  onConfirmGhost: (we: SessionExercise, ghost: SetDraft) => void;
  /** `ghostIndex` is set for a planned row not logged yet: Save keeps the change without logging */
  onOpenRow: (
    we: SessionExercise,
    row: { setId?: string; ghostIndex?: number; draft: SetDraft | null }
  ) => void;
  onAddSet: (we: SessionExercise) => void;
  /** Drops the last unlogged set: the exercise is planned with `sets` sets for this workout */
  onRemoveSet: (we: SessionExercise, sets: number) => void;
  /** Round + on a superset: one more planned set for each of these exercises */
  onAddRound: (members: SessionExercise[]) => void;
  /** Round − on a superset: each exercise is planned with its `sets`, one fewer than now */
  onRemoveRound: (removals: { we: SessionExercise; sets: number }[]) => void;
  onMenu: (we: SessionExercise) => void;
  /** Tap the name: the exercise's info page */
  onInfo: (we: SessionExercise) => void;
  /** The chart button: the exercise's progress, over the workout */
  onProgress?: (we: SessionExercise) => void;
  onDeleteSet: (setId: string) => void;
  /** Tap the "rested" line (or "+ rest") above a logged set: change its rest by hand */
  onEditRest: (set: { id: string; number: number; restSec: number | null }) => void;
  /** Swipe the next open row: skips that set this once */
  onSkipSet: (we: SessionExercise) => void;
  /** Tap the green ✓ of the latest set: back to unconfirmed, for a set confirmed by mistake */
  onUndoSet: (we: SessionExercise, setId: string) => void;
  /** Hold on a confirmed set: quick tags and a note */
  onNote: (setId: string) => void;
  /** A chip under the set just ticked, or in its reserve label's row: the set's reps in reserve */
  onReserve: (setId: string, reserve: number | null) => void;
  /** Tap a set's "2 left": its chips open again */
  onAskReserve: (setId: string) => void;
  /**
   * "Tag or note" on a row not logged yet: the tags are picked first and kept on the planned row
   * until its ✓
   */
  onNotePlanned: (we: SessionExercise, ghostIndex: number, draft: SetDraft) => void;
  /** Undo on the progression bump line: the rows go back to the unbumped start */
  onUndoBump: (we: SessionExercise) => void;
  /** Use on the step strip (spec 22): the harder step or the added kg, today and in the routine */
  onUseStep: (we: SessionExercise) => void;
  /** Not yet on the step strip: hidden until 2 more workouts at the top of the range */
  onStepNotYet: (we: SessionExercise) => void;
  /** "Set up plan" or "Use 9 kg" on the tendon plan banner */
  onPlanUse?: (we: SessionExercise) => void;
  /** The "Plan" chip: opens the plan's sheet to change or stop it */
  onPlanChip?: (we: SessionExercise) => void;
  /** "Not now" or "Not yet" on the tendon plan banner */
  onPlanLater?: (we: SessionExercise) => void;
  /** Undo on a guardrail fix's line: this exercise's part of the fixes goes (spec 2.2) */
  onUndoGuardrail: (we: SessionExercise) => void;
  /** Tap the 🔒 line of an exercise locked behind a spot warm-up: asks to skip the warm-up */
  onLocked: (we: SessionExercise) => void;
  /** − / + on a timed card: its sets not done yet move by `delta` seconds, today and in the routine */
  onShiftSeconds: (we: SessionExercise, delta: number) => void;
  /** The settings strip (spec 26): every set not ticked yet takes these values */
  onSettings: (we: SessionExercise, values: SetSettings) => void;
  /** "Use 20" on the target box: today and the routine take the other routine's target */
  onUseTarget: (we: SessionExercise) => void;
  /** "Keep 6" on the target box: hides it until the other routine changes again */
  onKeepTarget: (we: SessionExercise) => void;
  /** Undo on the "Now 20, same as Push" line */
  onUndoTarget: (we: SessionExercise) => void;
  /** ＋ on the warm-up box: these sets become the exercise's planned warm-ups */
  onAddWarmups: (we: SessionExercise, sets: SetDraft[]) => void;
  /** Skip on the warm-up box, as the ⋯ menu's "Not today": hides it, or skips the sets left */
  onWarmupSkip: (we: SessionExercise) => void;
  /** ⋯ on the warm-up box: not today, or off for this exercise */
  onWarmupMenu: (we: SessionExercise) => void;
  /** The step name on the warm-up box: pick which easier ladder step to warm up on */
  onWarmupStep: (we: SessionExercise) => void;
  /** ✓ on a planned warm-up; `last` is the final one, before the first working set */
  onConfirmWarmup: (we: SessionExercise, draft: SetDraft, last: boolean) => void;
  /** A warm-up set still to do (its place in the box) opens to change or delete it */
  onEditWarmup: (we: SessionExercise, index: number) => void;
  /** A duration or distance exercise's clock (see ActivityPanel); `startedAt` when set by hand */
  onActivityStart: (we: SessionExercise, startedAt?: number) => void;
  onActivityPause: (we: SessionExercise) => void;
  onActivityResume: (we: SessionExercise) => void;
  onActivityEnd: (we: SessionExercise) => void;
};

const GOAL_BLUE = "#64D2FF";
/** A new best logged in this workout */
const PR_GOLD = "#FFD60A";
/** A set row's face; opaque, so the swipe actions behind it stay hidden */
const ROW_FILL = "#2c2c2b";
/** As wide as the grey ✓ button (an icon-only pillSm is square, 36), so the tag button lines up */
const CHECK_SLOT = 36;
/** The set to ✓ next: its border, glow and ✓ */
const NEXT_GREEN = "#4ADE80";
const NEXT_FILL = "#2f3a31";
/** The next box round the next set: a darker green than the row, so the row stands out in it */
const NEXT_BOX_FILL = "#0f2a17";
/** The tendon plan's max test set: blue, so it reads apart from a usual next set */
const TEST_BLUE = "#0A84FF";
const TEST_BOX_FILL = "#0b1f38";
const NEXT_CHECK = "#22C55E";

/**
 * The glow around the set to ✓ next, breathing slowly. It sits behind the row, outside the
 * swipeable that clips. With Reduce Motion it holds still.
 */
const NextGlow = ({ children }: { children: React.ReactNode }) => {
  const reduceMotion = useReducedMotion();
  const glow = useSharedValue(0.7);
  useEffect(() => {
    glow.value = reduceMotion
      ? 0.7
      : withRepeat(
          withSequence(
            withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
            withTiming(0.35, { duration: 1200, easing: Easing.inOut(Easing.sin) })
          ),
          -1
        );
  }, [reduceMotion, glow]);
  const style = useAnimatedStyle(() => ({ opacity: glow.value }));
  return (
    <View>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            borderRadius: 12,
            boxShadow: `0 0 16px 2px ${NEXT_GREEN}99`,
          },
          style,
        ]}
      />
      {children}
    </View>
  );
};
const WARMUP_COLOR = "#FF9F0A";
/** The next warm-up box's fill: the warm-up colour, dark */
const WARMUP_FILL = "#2a1d0a";
/** The line under a logged set that fell short of its planned row */
const MISSED_ORANGE = "#FF9F0A";
/** A superset row's round label ("R1") in its lane */
const ROUND_GREY = "#a1a1a6";

/** " · +10 kg" → the text around the first kg, so the kg alone can be coloured. */
const splitKg = (text: string) => {
  const m = text.match(/\+?\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)? kg/);
  if (!m || m.index == null) return null;
  return {
    before: text.slice(0, m.index),
    kg: m[0],
    after: text.slice(m.index + m[0].length),
  };
};

/** "25 s · +5 kg" → its time and the rest, for a hold's text; null when it starts with no time */
const splitLeadingTime = (text: string) => {
  const m = text.match(/^(\d+(?::\d{2})?(?: s| min)?)(.*)$/);
  return m ? { time: m[1], rest: m[2] } : null;
};

const KgText = ({
  text,
  trend,
  gold = false,
}: {
  text: string;
  trend: Trend | null | undefined;
  /** A load PR in this workout: the kg turns gold */
  gold?: boolean;
}) => {
  const parts = trend || gold ? splitKg(text) : null;
  if (!parts) return <>{text}</>;
  return (
    <>
      {parts.before}
      <P style={gold ? { color: PR_GOLD } : trendStyle(trend)} fontFamily="Arimo-Bold">
        {parts.kg}
      </P>
      {parts.after}
    </>
  );
};
const GUTTER = 28;
const DOT_TOP = 18;

/** The timeline's line and this card's dot: a ring while open, a green ✓ when done, grey when skipped. */
const Gutter = ({
  state,
  color,
  celebrate,
  onCelebrated,
}: {
  state: CardState;
  color: string;
  celebrate: boolean;
  onCelebrated: () => void;
}) => (
  <View style={{ width: GUTTER, zIndex: 2 }}>
    <View
      className="absolute bottom-0 top-0 bg-[#3a3a39]"
      style={{ left: GUTTER / 2 - 1, width: 2 }}
    />
    <View
      className="absolute items-center justify-center"
      style={{ left: 0, width: GUTTER, top: DOT_TOP - 11, height: 22 }}
    >
      {state === "done" ? (
        <View
          className="items-center justify-center rounded-full size-[22px]"
          style={{ backgroundColor: GREEN }}
        >
          <Icon name="check" size={15} color="#0b2e19" />
        </View>
      ) : state === "skipped" ? (
        <View className="rounded-full size-3.5 bg-[#5a5a5e]" />
      ) : (
        <View
          className="rounded-full size-4 bg-background"
          style={{ borderWidth: 3, borderColor: color }}
        />
      )}
      {celebrate && (
        <View style={{ position: "absolute", left: GUTTER / 2, top: 11 }}>
          <Confetti accent={color} onDone={onCelebrated} />
        </View>
      )}
    </View>
  </View>
);

const DeleteAction = ({ onPress }: { onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel="Delete set"
    onPress={onPress}
    className="items-center justify-center ml-2 rounded-xl w-[84px] bg-[#3a2321]"
  >
    <Icon name="trash" size={20} color="#ff6961" />
    <P className="text-[13px] text-[#ff6961]" fontFamily="Rubik-Medium">
      Delete
    </P>
  </Pressable>
);

const SkipAction = ({ onPress }: { onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel="Skip this set"
    onPress={onPress}
    className="items-center justify-center ml-2 rounded-xl w-[84px] bg-[#3a3318]"
  >
    <Icon name="skip" size={20} color="#FFD60A" />
    <P className="text-[13px] text-[#FFD60A]" fontFamily="Rubik-Medium">
      Skip
    </P>
  </Pressable>
);

/** " · Pain: Left wrist 4" with the reason's icon inline, inside a line of text */
const SkipWhy = ({ why, size }: { why: SkipLabel | null; size: number }) =>
  why ? (
    <>
      {" · "}
      <Icon name={why.icon} size={size} /> {why.text}
    </>
  ) : null;

/** A set skipped this once: it keeps its place, dashed and empty, with Undo. */
const SkippedRow = ({
  label,
  tag,
  round,
  name,
  why,
  onUndo,
}: {
  label: string;
  tag?: string;
  /** A superset lane's round label ("R2"), in place of the set number */
  round?: string;
  name?: string;
  /** Why it was skipped, e.g. "Pain: Left wrist 4" with its icon (see skipLabel) */
  why?: SkipLabel | null;
  onUndo?: () => void;
}) => (
  <View
    className={`flex-row items-center gap-3 px-2 rounded-xl ${name ? "h-14" : "h-12"}`}
    style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: "#3a3a39" }}
  >
    <View className="items-center w-8">
      {tag ? (
        <View className="items-center justify-center px-1.5 h-6 rounded-md bg-[#3a3a39]">
          <P className="text-[12px]" fontFamily="Rubik-SemiBold">
            {tag}
          </P>
        </View>
      ) : round ? (
        <P className="text-[12px]" fontFamily="Rubik-SemiBold" style={{ color: "#6b6b6e" }}>
          {round}
        </P>
      ) : (
        <View className="items-center">
          <P className="text-[#6b6b6e] leading-[19px]" fontFamily="Rubik-Medium">
            {label}
          </P>
          <P className="text-[11px] leading-[13px] text-[#6b6b6e]">set</P>
        </View>
      )}
    </View>
    <View className="justify-center flex-1">
      {name && (
        <P className="text-[12px] leading-[14px] text-[#a1a1a6]" numberOfLines={1}>
          {name}
        </P>
      )}
      <P className="text-[16px] text-[#6b6b6e]" numberOfLines={1}>
        {tag ? "skipped this round" : "skipped"}
        {why ? (
          <P className="text-[13px] text-[#a1a1a6]">
            <SkipWhy why={why} size={13} />
          </P>
        ) : null}
      </P>
    </View>
    {onUndo && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Undo skipping ${tag ?? (round ? `round ${label}` : `set ${label}`)}`}
        onPress={onUndo}
        hitSlop={10}
        className="px-2 active:opacity-60"
      >
        <P className="text-[13px] text-[#64D2FF]" fontFamily="Rubik-SemiBold">
          Undo
        </P>
      </Pressable>
    )}
  </View>
);

const ROW_OUT_MS = 220;
const ROW_SHUT_MS = 200;
/** The gap between rows (gap-1.5) */
const ROW_GAP = 6;

/**
 * A set row that fades in when added. A `leaving` row (− Set) slides out to the left, then its
 * space closes so what is below rises into it; the card keeps its size meanwhile (see `removeSet`).
 * A `fresh` row, just added with + Set, glows green for a moment.
 */
const RowMotion = ({
  fresh,
  leaving = false,
  children,
}: {
  fresh: boolean;
  leaving?: boolean;
  children: React.ReactNode;
}) => {
  const out = useSharedValue(0);
  const shut = useSharedValue(0);
  const height = useSharedValue(0);
  useEffect(() => {
    out.value = leaving
      ? withTiming(1, { duration: ROW_OUT_MS, easing: Easing.in(Easing.cubic) })
      : 0;
    shut.value = leaving
      ? withDelay(
          ROW_OUT_MS,
          withTiming(1, { duration: ROW_SHUT_MS, easing: Easing.inOut(Easing.cubic) })
        )
      : 0;
  }, [leaving]);
  const outStyle = useAnimatedStyle(() =>
    shut.value > 0
      ? {
          opacity: 0,
          height: height.value * (1 - shut.value),
          // The gap above it closes too, so nothing jumps when the row is finally deleted
          marginTop: -ROW_GAP * shut.value,
          overflow: "hidden",
        }
      : { opacity: 1 - out.value, transform: [{ translateX: -out.value * 420 }] }
  );
  const glow = useSharedValue(fresh ? 1 : 0);
  // The row mounts before the screen marks it fresh, so the glow starts when `fresh` turns on
  useEffect(() => {
    if (fresh)
      glow.value = withSequence(
        withTiming(1, { duration: 0 }),
        withTiming(0, { duration: 1400, easing: Easing.in(Easing.quad) })
      );
  }, [fresh]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      style={outStyle}
      onLayout={e => {
        if (!leaving) height.value = e.nativeEvent.layout.height;
      }}
    >
      {children}
      {fresh && (
        <Animated.View
          pointerEvents="none"
          className="absolute inset-0 rounded-xl border-[1.5px] border-[#30D158] bg-[#30D1581f]"
          style={glowStyle}
        />
      )}
    </Animated.View>
  );
};

/**
 * A 4 px bar on a set row's bottom edge, 0 on the left and the goal's top on the right: the goal
 * range is a light-blue stretch, the set fills it solid blue.
 */
const GoalBar = ({ zoneStart, fill }: { zoneStart: number; fill: number | null }) => (
  <View
    // Absolute children sit inside the row's border, past its padding: edge to edge
    className="absolute bottom-0 left-0 right-0 h-1 bg-[#3a3a39]"
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
  >
    <View
      className="absolute top-0 bottom-0 right-0"
      style={{ left: `${zoneStart * 100}%`, backgroundColor: `${GOAL_BLUE}4D` }}
    />
    {fill != null && fill > 0 && (
      <View
        className="absolute top-0 bottom-0 left-0"
        style={{ width: `${fill * 100}%`, backgroundColor: GOAL_BLUE }}
      />
    )}
  </View>
);

const SetRow = ({
  we,
  row,
  ghost,
  lastWork,
  lastRests,
  tag,
  round,
  name,
  outlined,
  bandNames,
  bandsById,
  exerciseNames,
  editable,
  checkable = true,
  bumped = null,
  target = null,
  settings = [],
  stripValues,
  pr = null,
  reserveRef,
  planRange = null,
  asking = false,
  skipHint = null,
  h,
}: {
  we: SessionExercise;
  row: CardRow;
  /** A logged set that set a new best in this workout (livePr): its number turns gold */
  pr?: PrKind | null;
  ghost: SetDraft | null;
  /** The exercise's settings (spec 26): the row shows its values as chips before the numbers */
  settings?: ExerciseSetting[];
  /** The strip's values: a row with no ghost shows them, as ✓ saves them */
  stripValues?: SetSettings;
  /** A logged work set's planned row as it showed before ✓, for the missed-target line */
  target?: SetDraft | null;
  /** Last time's work sets (each with its style tags) and the rest before each, to colour this set against */
  lastWork: SetDraft[];
  lastRests: (number | null)[];
  tag?: string;
  /** A superset lane's round label ("R2"): the lane names the exercise, the label says the round */
  round?: string;
  /** A superset row's exercise name, small above the numbers, so A1 needn't be looked up */
  name?: string;
  outlined: boolean;
  bandNames: Map<string, string>;
  bandsById: Map<string, SelectEquipment>;
  /** Exercise names by id, for a warm-up done as an easier ladder step */
  exerciseNames: Map<string, string>;
  editable: boolean;
  /**
   * The exercise's first open row: only it gets a ✓, so a later row can't be logged ahead of it
   * (a ✓ always adds the next set, which would log set 3's values as set 1)
   */
  checkable?: boolean;
  /** What the progression bump stepped up on this row, if it did: that value shows green */
  bumped?: BumpKind | null;
  /** A plan exercise's rep range ("8–10"): an open row not changed by hand shows it for its count */
  planRange?: string | null;
  /** The reserve coach mark's target (roadmap 9 ②): set on the row whose chips it explains */
  reserveRef?: HintRef;
  /** The set was just ticked: its reps-in-reserve chips show under it */
  asking?: boolean;
  /** The swipe-to-skip hint, when this is its row (roadmap 9 ③) */
  skipHint?: SkipHintTarget | null;
  h: CardHandlers;
}) => {
  const kind = we.exercise.kind as ExerciseKind;
  const loadStyle = we.exercise.loadStyle as LoadStyle;
  const set = row.confirmed ? we.sets[row.index] : undefined;
  // A warm-up done as an easier ladder step names it: "Pike push-up" above "8 reps"
  const stepName =
    set?.exerciseId && set.exerciseId !== we.exerciseId
      ? exerciseNames.get(set.exerciseId)
      : undefined;
  name = stepName ?? name;
  // A logged set's editor starts with its style tags on (a ghost carries last time's own)
  const draft = set
    ? { ...toDraft(set), style: parseSetTags(set.tags).tags.filter(isStyleTag) }
    : ghost;
  // Without history, show (in grey) the target that ✓ would save
  const shown =
    draft ??
    (editable
      ? withStripValues(
          confirmDraft(null, kind, we.exercise.perSide, we.targetMin, we.targetMax, we.timed),
          stripValues
        )
      : null);
  // The bands show as chips after the text, so the text leaves them out
  const text = shown
    ? formatSet(
        shown.segments.map(s => ({ ...s, bands: [] })),
        kind,
        loadStyle,
        bandNames
      )
    : "—";
  // One chip per setting value ("notch 8", "Chair"), only once the row has any value
  const settingChips =
    settings.length && settings.some(s => settingRank(s, shown?.settings?.[s.id]) != null)
      ? settings.map(s => ({ id: s.id, text: valueText(s, shown?.settings?.[s.id]) }))
      : [];
  const fullText = shown
    ? [
        ...settingChips.map(c => c.text),
        formatSet(shown.segments, kind, loadStyle, bandNames),
      ].join(" · ")
    : "—";
  // A drop set's later bands stay off the row: only its first segment's bands get chips
  const chips = (shown?.segments[0]?.bands ?? []).flatMap(b => {
    const band = bandsById.get(b.equipmentId);
    return band ? [{ band, wraps: b.wraps }] : [];
  });
  // A small grey "reps" after the count, so a bare "8" reads as 8 reps
  const reps = kind === "reps" ? splitLeadingReps(text) : null;
  // A per-side set ("15L 12R · 6.5 kg") colours each side's count on its own
  const sideReps = kind === "reps" && !reps ? splitSideReps(text) : null;
  // A per-side time ("2 min each side", "L 30 s · R 45 s") greys its side words, like "reps"
  const sideTime = !reps && !sideReps ? splitSideTime(text) : null;
  // A hold's text split at its time ("25 s" · "+5 kg"), so the time alone can be coloured
  const heldText = !reps && !sideReps && !sideTime ? splitLeadingTime(text) : null;
  const warmupRow = row.label === "W";
  // What screen readers call the row: in a lane "Chin-up round 2", since R2 alone names no exercise
  const who = tag ?? (round ? `${we.exercise.name} round ${row.label}` : `set ${row.label}`);

  // A logged work set against the same set number last time
  const workIndex =
    set && !set.warmup ? we.sets.slice(0, row.index).filter(s => !s.warmup).length : null;
  // A row not logged yet that was changed by hand (the editor, or "Same for sets 2–4?") holds the
  // user's own numbers: it compares with last time like a logged set, as the bump's green is gone
  const edited =
    !set && ghost && !ghost.warmup && row.ghostIndex != null
      ? parsePlannedDrafts(we.plannedDrafts)[row.ghostIndex]
      : null;
  const compared = set ? toDraft(set) : edited && !edited.warmup ? ghost : null;
  const compareIndex = set ? workIndex : compared ? row.ghostIndex! : null;
  const lastSet = compareIndex != null ? lastWork[compareIndex] : undefined;
  const comparedStyle = set ? parseSetTags(set.tags).tags : (compared?.style ?? []);
  // Done another way than last time (Slow, Paused...): the numbers don't compare, so no colours
  const otherStyle = !!compared && !!lastSet && !sameStyle(comparedStyle, lastSet.style);
  const trend =
    compared && lastSet && !otherStyle
      ? compareSet(compared, lastSet, kind, bandsById, we.timed)
      : null;
  // Less band help than last time: today's chips go green, or with no band left the main number
  const lessBand = trend?.band === "better";
  const bandGreenNumber = lessBand && chips.length === 0;
  // The main count's colour: reps, or a hold's seconds (a timed row of a reps exercise too)
  const countTrend =
    (trend?.time !== undefined ? trend.time : trend?.reps) ?? (bandGreenNumber ? "better" : null);
  const sideTrend =
    sideReps && compared && lastSet && !otherStyle ? compareSides(compared, lastSet, kind) : null;
  // All the kg came off: no kg in the text to colour red, so say how much is gone
  const kgDrop =
    compared && trend?.load === "worse" && !splitKg(text) ? kgDropText(compared, lastSet) : null;
  // An unconfirmed row the bump stepped up shows the stepped value green: the kg, the seconds, or
  // the band chips (with no band left after the lightest, the main number instead)
  const bump = set ? null : bumped;
  const loadTrend = bump === "kg" ? "better" : trend?.load;
  const greenChips = (bump === "band" || lessBand) && chips.length > 0;
  const greenNumber = bump === "time" || (bump === "band" && chips.length === 0);
  const restToday = workIndex != null ? (restsBefore(we.sets)[workIndex] ?? null) : null;
  // Fell short of what the row showed before ✓ (last time's set is the red above, not this);
  // reaching the goal's top always reaches it
  const missed =
    set && target && workIndex != null
      ? missedTargetText(
          target,
          toDraft(set),
          kind,
          loadStyle,
          bandNames,
          we.timed ? null : goalTop(kind, we.targetMin, we.targetMax),
          // Inside a closed goal range (8–12) isn't a miss
          we.timed || goalTop(kind, we.targetMin, we.targetMax) == null ? null : we.targetMin
        )
      : null;
  const restLast = workIndex != null ? (lastRests[workIndex] ?? null) : null;
  const editRest =
    set && !set.skipped && editable && workIndex != null
      ? () => h.onEditRest({ id: set.id, number: workIndex + 1, restSec: restToday })
      : undefined;

  // Any row not logged yet takes tags and a note too, kept on the planned row until its ✓
  const plannedNote = !set && editable && row.ghostIndex != null ? shown : null;
  const pending = plannedNote?.pending;
  // A planned row saved with style tags (Slow eccentric…) shows them before ✓, with any pending ones
  const saved = shown?.pending;
  const savedTags: SetTags = saved
    ? { ...parseSetTags(saved.tags), pain: saved.pain ?? [] }
    : EMPTY_TAGS;
  const plannedTags = set
    ? null
    : withStyle(savedTags, [...savedTags.tags.filter(isStyleTag), ...(shown?.style ?? [])]);
  const labels = set
    ? tagLabels({ ...parseSetTags(set.tags), pain: set.pain })
    : plannedTags
      ? tagLabels(plannedTags)
      : [];
  const note = set?.note ?? (pending?.note.trim() || null);
  const openNote =
    set && editable
      ? () => h.onNote(set.id)
      : plannedNote
        ? () => h.onNotePlanned(we, row.ghostIndex!, plannedNote)
        : undefined;
  // The exercise's latest set: its ✓ undoes it
  const latest = !!set && row.index === we.sets.length - 1;
  // Reps in reserve (spec 33): this card's row kind, since a timed row is a hold whatever its exercise
  const reserveKind = rowKind(kind, we.timed);
  const asksHere = !!set && asksReserve(set, reserveKind, we.section, we.timed);
  const held = set && reserveKind === "time" ? heldSeconds(toDraft(set).segments) : 0;
  const reserveText =
    asksHere && set!.reserve != null ? reserveLabel(reserveKind, held, set!.reserve) : null;

  // A small pop from the ✓ when this row's set is logged now (not for sets logged before opening)
  const [burst, setBurst] = useState(0);
  const loggedId = useRef(set?.id);
  useEffect(() => {
    if (set && !set.skipped && !loggedId.current) setBurst(b => b + 1);
    loggedId.current = set?.id;
  }, [set?.id]);

  // Only the next open row can be skipped: a skip takes the exercise's next set's place
  const skippable = !set && editable && row.index === we.sets.length;
  // The swipe-to-skip hint: its caption under the row and, once per workout, a peek at Skip
  const hint = skippable ? skipHint : null;
  const swipe = useRef<SwipeableMethods>(null);
  const onPeeked = useRef(hint?.onPeeked);
  useEffect(() => {
    onPeeked.current = hint?.onPeeked;
  });
  const peek = !!hint?.peek;
  useEffect(() => {
    if (!peek) return;
    // The skip swipeable is mounted whenever the row has the hint
    const swipeable = swipe.current;
    let open = false;
    const show = setTimeout(() => {
      open = true;
      swipeable?.openRight();
    }, PEEK_DELAY_MS);
    const hide = setTimeout(() => {
      open = false;
      swipeable?.close();
      onPeeked.current?.();
    }, PEEK_DELAY_MS + PEEK_HOLD_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
      // Cut short (the row was logged, or a coach mark took the screen): never leave it open
      if (open) swipeable?.close();
    };
  }, [peek]);

  if (set?.skipped)
    return (
      <SkippedRow
        label={row.label}
        tag={tag}
        round={round}
        name={name}
        why={skipLabel(set.skipPain)}
        onUndo={editable ? () => h.onDeleteSet(set.id) : undefined}
      />
    );
  // The goal bar on the row's bottom edge (work sets only): a warm-up isn't aiming at the goal
  const bar = warmupRow ? null : goalBar(kind, we.targetMin, we.targetMax, set ? draft : null);

  const body = (
    <View
      className="px-2 rounded-xl overflow-hidden"
      style={{
        borderWidth: 2,
        borderColor: outlined ? NEXT_GREEN : "transparent",
        // Set here, not as a class: beside this style the class's bg was dropped, and the swipe
        // row's Delete showed through
        backgroundColor: outlined ? NEXT_FILL : ROW_FILL,
        paddingBottom: bar ? 4 : 0,
      }}
    >
      <View
        className={
          name
            ? outlined
              ? "flex-row items-center gap-3 min-h-[66px]"
              : "flex-row items-center gap-3 min-h-14"
            : outlined
              ? "flex-row items-center gap-3 min-h-[58px]"
              : "flex-row items-center gap-3 min-h-12"
        }
      >
        <View className="items-center w-8">
          {tag ? (
            <View className="items-center justify-center px-1.5 h-6 rounded-md bg-[#3a3a39]">
              <P className="text-[12px]" fontFamily="Rubik-SemiBold">
                {tag}
              </P>
            </View>
          ) : round && !warmupRow ? (
            <P className="text-[12px]" fontFamily="Rubik-SemiBold" style={{ color: ROUND_GREY }}>
              {round}
            </P>
          ) : (
            <View className="items-center">
              {warmupRow ? (
                <Icon name="flame" size={20} color={WARMUP_COLOR} accessibilityLabel="Warm-up" />
              ) : (
                <P
                  className={
                    outlined ? "text-white leading-[19px]" : "text-[#8e8e93] leading-[19px]"
                  }
                  fontFamily="Rubik-Medium"
                >
                  {row.label}
                </P>
              )}
              {/* The flame alone: "warm-up" didn't fit the narrow column */}
              {!warmupRow && <P className="text-[11px] leading-[13px] text-[#6b6b6e]">set</P>}
            </View>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${tag ?? (round ? who : `Set ${row.label}`)}: ${fullText}, edit`}
          disabled={!editable}
          onPress={() =>
            h.onOpenRow(we, {
              setId: set?.id,
              ghostIndex: set ? undefined : (row.ghostIndex ?? undefined),
              // A logged set's editor shows its how it felt, pain spots and note too
              draft:
                set && draft
                  ? { ...draft, pending: { tags: set.tags, note: set.note ?? "", pain: set.pain } }
                  : draft,
            })
          }
          onLongPress={openNote}
          accessibilityHint={openNote ? "Hold to tag the set or add a note" : undefined}
          accessibilityActions={
            openNote ? [{ name: "longpress", label: "Tag or note" }] : undefined
          }
          onAccessibilityAction={e => e.nativeEvent.actionName === "longpress" && openNote?.()}
          className="justify-center self-stretch flex-1 py-1.5"
        >
          {name && (
            <P className="text-[12px] leading-[14px] text-[#a1a1a6]" numberOfLines={1}>
              {name}
            </P>
          )}
          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
            {settingChips.map(c => (
              <View key={c.id} className="justify-center h-6 px-1.5 rounded-md bg-[#3a3a39]">
                <P
                  className={set ? "text-[13px] text-white" : "text-[13px] text-[#a1a1a6]"}
                  fontFamily="Rubik-SemiBold"
                >
                  {c.text}
                </P>
              </View>
            ))}
            <P
              className={
                set
                  ? "flex-shrink text-[17px] text-white"
                  : outlined
                    ? "flex-shrink text-[18px] text-[#e5e5e5]"
                    : "flex-shrink text-[17px] text-[#6b6b6e]"
              }
              fontFamily="Arimo-Bold"
              numberOfLines={1}
            >
              {tag && set?.warmup ? (
                <>
                  <Icon name="flame" size={16} color={WARMUP_COLOR} />{" "}
                </>
              ) : null}
              {reps ? (
                <>
                  <P
                    style={
                      pr === "reps" || pr === "hold"
                        ? { color: PR_GOLD }
                        : greenNumber
                          ? { color: GREEN }
                          : trendStyle(countTrend)
                    }
                    fontFamily="Arimo-Bold"
                  >
                    {!set && !edited && planRange ? planRange : reps.count}
                  </P>
                  <P className="text-[13px] text-[#8e8e93]"> reps</P>
                  <KgText text={reps.rest} trend={loadTrend} gold={pr === "load"} />
                </>
              ) : sideReps ? (
                <>
                  <P style={trendStyle(sideTrend?.[sideReps[0].side])} fontFamily="Arimo-Bold">
                    {sideReps[0].text}
                  </P>{" "}
                  <P style={trendStyle(sideTrend?.[sideReps[1].side])} fontFamily="Arimo-Bold">
                    {sideReps[1].text}
                  </P>
                  <KgText text={sideReps[2]} trend={loadTrend} />
                </>
              ) : sideTime ? (
                sideTime.map((p, i) =>
                  p.dim ? (
                    <P key={i} className="text-[13px] text-[#8e8e93]">
                      {p.text}
                    </P>
                  ) : i === sideTime.length - 1 ? (
                    <KgText key={i} text={p.text} trend={loadTrend} />
                  ) : (
                    <P
                      key={i}
                      style={greenNumber ? { color: GREEN } : trendStyle(countTrend)}
                      fontFamily="Arimo-Bold"
                    >
                      {p.text}
                    </P>
                  )
                )
              ) : greenNumber ? (
                <P style={{ color: GREEN }} fontFamily="Arimo-Bold">
                  {text}
                </P>
              ) : countTrend && heldText ? (
                // A hold that beat (or missed) last time: its time coloured, then the kg as usual
                <>
                  <P style={trendStyle(countTrend)} fontFamily="Arimo-Bold">
                    {heldText.time}
                  </P>
                  <KgText text={heldText.rest} trend={loadTrend} />
                </>
              ) : (
                <KgText text={text} trend={loadTrend} />
              )}
              {kgDrop ? (
                <P className="text-[13px]" style={trendStyle("worse")}>
                  {` ${kgDrop}`}
                </P>
              ) : null}
              {otherStyle && set ? (
                <P className="text-[13px] text-[#8e8e93]"> · different style</P>
              ) : null}
            </P>
          </View>
          {chips.length > 0 && (
            // Bands on their own line under the numbers, so a long kg or tag text never crowds them
            <View className="flex-row flex-wrap items-center gap-1 mt-1">
              {chips.map((c, i) => (
                <BandChip
                  key={`${c.band.id}-${i}`}
                  band={c.band}
                  wraps={c.wraps}
                  highlight={greenChips}
                />
              ))}
            </View>
          )}
        </Pressable>
        {openNote && (
          // Every set's own tag button, so tagging never depends on knowing about the hold
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Tag or note for ${who}`}
            onPress={openNote}
            hitSlop={6}
          >
            {({ pressed }) => (
              <Lip
                pressed={pressed}
                lip={3}
                sink={2}
                // Orange once the set has a tag or note
                color={labels.length || note ? "#6b4a12" : "#3a3a39"}
                lipColor={labels.length || note ? "#3d2a08" : "#1f1f1e"}
                radius={9}
                height={32}
                width={34}
                faceClassName="items-center justify-center"
              >
                <Icon name="tag" size={24} />
              </Lip>
            )}
          </Pressable>
        )}
        {set && editable && latest ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Undo ${who}`}
            onPress={() => h.onUndoSet(we, set.id)}
            hitSlop={10}
            className="items-center active:opacity-60"
            style={{ width: CHECK_SLOT }}
          >
            <Icon name="check-circle" size={24} color={GREEN} />
          </Pressable>
        ) : set ? (
          <View className="items-center" style={{ width: CHECK_SLOT }}>
            <Icon name="check-circle" size={24} color={GREEN} />
          </View>
        ) : editable ? (
          // Grey until done: only a confirmed set turns green. The set to ✓ next gets a bigger green
          // ✓ in a light ring, so it is the one button to press. A later row keeps the ✓'s room,
          // hidden, so its numbers line up with the rows above
          <View
            pointerEvents={checkable ? "auto" : "none"}
            accessibilityElementsHidden={!checkable}
            importantForAccessibility={checkable ? "auto" : "no-hide-descendants"}
            style={[
              outlined
                ? { borderWidth: 2, borderColor: "#86EFAC", borderRadius: 15, padding: 2 }
                : undefined,
              !checkable && { opacity: 0 },
            ]}
          >
            <RealButton
              variant="neutral"
              size={outlined ? "pill" : "pillSm"}
              color={outlined ? NEXT_CHECK : undefined}
              textColor={outlined ? "#FFFFFF" : undefined}
              icon="check"
              accessibilityLabel={`Confirm ${who}`}
              onPress={() =>
                // A run needs its own km and time, so ✓ opens the editor instead of copying last time
                kind === "distance"
                  ? h.onOpenRow(we, { draft })
                  : h.onConfirmGhost(
                      we,
                      confirmDraft(
                        ghost,
                        kind,
                        we.exercise.perSide,
                        we.targetMin,
                        we.targetMax,
                        we.timed
                      )
                    )
              }
            />
          </View>
        ) : null}
      </View>
      {labels.length > 0 || note || reserveText ? (
        // Under the set, lined up with its text: coloured tags, then the note; tap to change them
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit tags and note"
          disabled={!openNote}
          onPress={openNote}
          className="flex-row flex-wrap items-center gap-1.5 pb-2.5 pl-11 -mt-1"
        >
          {reserveText ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${reserveText}, change`}
              disabled={!editable}
              onPress={() => h.onAskReserve(set!.id)}
              className="justify-center px-2 h-6 rounded-[7px]"
              style={{ backgroundColor: `${RESERVE_COLORS[set!.reserve!]}2E` }}
            >
              <P
                className="text-[13px]"
                fontFamily="Rubik-SemiBold"
                style={{ color: RESERVE_COLORS[set!.reserve!] }}
              >
                {reserveText}
              </P>
            </Pressable>
          ) : null}
          {labels.map(l => (
            <View
              key={l.text}
              className="justify-center px-2 h-6 rounded-[7px]"
              style={{ backgroundColor: `${l.color}2E` }}
            >
              <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: l.color }}>
                {l.text}
              </P>
            </View>
          ))}
          {note ? <P className="flex-shrink text-[14px] text-[#a1a1a6]">{note}</P> : null}
        </Pressable>
      ) : null}
      {asking && asksHere && editable && (
        // Under the set just ticked: one tap, or nothing; it closes on the next ✓. The first time,
        // the coach mark explains them here, before any pick
        <View ref={reserveRef} collapsable={false} className="pb-2.5 pl-11 pr-1">
          <ReserveChips
            kind={reserveKind}
            held={held}
            value={set!.reserve ?? null}
            onPick={v => h.onReserve(set!.id, v)}
          />
        </View>
      )}
      {bar && <GoalBar zoneStart={bar.zoneStart} fill={bar.fill} />}
    </View>
  );

  const content = skippable ? (
    <ReanimatedSwipeable
      ref={swipe}
      {...SWIPE}
      renderRightActions={() => <SkipAction onPress={() => h.onSkipSet(we)} />}
    >
      {body}
    </ReanimatedSwipeable>
  ) : !set || !editable ? (
    body
  ) : (
    <ReanimatedSwipeable
      {...SWIPE}
      renderRightActions={() => <DeleteAction onPress={() => h.onDeleteSet(set.id)} />}
    >
      {body}
    </ReanimatedSwipeable>
  );
  // The pop sits outside the swipeable, which clips, and above the next row while it plays
  return (
    <View style={burst ? { zIndex: 10 } : undefined}>
      {restToday != null ? (
        // The rest taken before this set, against last time's; tap to change it
        <Pressable
          disabled={!editRest}
          onPress={editRest}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Rested ${formatSeconds(restToday)}, change`}
          className="self-start"
        >
          <P className="pb-1 text-[12px] text-[#8e8e93] pl-11">
            <P
              style={[
                trendStyle(compareRest(restToday, restLast)),
                editRest ? { textDecorationLine: "underline", textDecorationStyle: "dashed" } : {},
              ]}
            >
              rested {formatSeconds(restToday)}
            </P>
            {restLast != null ? ` · last time ${formatSeconds(restLast)}` : ""}
          </P>
        </Pressable>
      ) : editRest && workIndex ? (
        // No rest saved (no timer ran): a faint way to add one, never before the first work set
        <Pressable
          onPress={editRest}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Add the rest before this set"
          className="self-start"
        >
          <P className="pb-1 text-[12px] text-[#636366] pl-11">+ rest</P>
        </Pressable>
      ) : null}
      {outlined ? <NextGlow>{content}</NextGlow> : content}
      {hint && <SkipHintCaption onClose={hint.onClose} />}
      {missed && (
        <P className="pt-1 text-[12px] pl-11" style={{ color: MISSED_ORANGE }}>
          {missed}
        </P>
      )}
      <SetPop we={we} setId={set && !set.skipped ? set.id : undefined} />
      {burst > 0 && (
        <View pointerEvents="none" style={{ position: "absolute", right: 20, top: 24 }}>
          <Confetti key={burst} size="small" accent={GREEN} onDone={() => setBurst(0)} />
        </View>
      )}
    </View>
  );
};

/**
 * The dashed warm-up box under an exercise's name: the suggested warm-up sets with ＋ and ⋯, then,
 * once ＋ planned them, each set still to do with its ✓ (logging it starts a short rest).
 */
const WarmupBoxView = ({
  we,
  box,
  bandNames,
  bandsById,
  h,
  next = false,
  then,
}: {
  we: SessionExercise;
  box: WarmupBox;
  bandNames: Map<string, string>;
  bandsById: Map<string, SelectEquipment>;
  h: CardHandlers;
  /** The workout's next set is this exercise's: its first warm-up set gets the next box */
  next?: boolean;
  /**
   * "Then: Set 1 · 8–10 reps · +10 kg", under the box while it holds the next set; the aim is in
   * the Goal blue, like the next box's
   */
  then?: { set: string; aim: string; kg?: string } | null;
}) => {
  // Done as an easier ladder step, the sets read in that step's units
  const as = box.step?.exercise ?? we.exercise;
  // The whole set in words, for screen readers; on screen the bands show as chips after the text
  const label = (s: SetDraft) =>
    formatSet(s.segments, as.kind as ExerciseKind, as.loadStyle as LoadStyle, bandNames);
  const text = (s: SetDraft) =>
    formatSet(
      s.segments.map(g => ({ ...g, bands: [] })),
      as.kind as ExerciseKind,
      as.loadStyle as LoadStyle,
      bandNames
    );
  // The first segment's bands as chips, as on a working set's row
  const chipsOf = (s: SetDraft) =>
    (s.segments[0]?.bands ?? []).flatMap((b, j) => {
      const band = bandsById.get(b.equipmentId);
      return band ? [<BandChip key={`${band.id}-${j}`} band={band} wraps={b.wraps} />] : [];
    });
  const planned = box.kind === "planned";
  // A small grey "reps" after the count, as on the set rows, so "8" reads as 8 reps
  const shown = (s: SetDraft) => {
    const t = text(s);
    const reps = as.kind === "reps" ? splitLeadingReps(t) : null;
    return reps ? (
      <>
        {reps.count}
        <P className="text-[13px] text-[#8e8e93]"> reps</P>
        {reps.rest}
      </>
    ) : (
      t
    );
  };
  return (
    <View
      className="gap-2 px-3 py-2.5 rounded-[14px]"
      style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: WARMUP_COLOR }}
    >
      <View className="flex-row items-center gap-2">
        <Icon name="flame" size={16} color={WARMUP_COLOR} />
        <P
          className="flex-1 text-[15px]"
          fontFamily="Rubik-SemiBold"
          style={{ color: WARMUP_COLOR }}
          numberOfLines={1}
        >
          {planned
            ? `Warm-up · ${box.total - box.sets.length + 1} of ${box.total}`
            : `Warm-up · ${box.sets.length} ${box.sets.length === 1 ? "set" : "sets"}`}
        </P>
        {!planned && (
          <RealButton
            size="pillSm"
            icon="add"
            color={WARMUP_COLOR}
            accessibilityLabel="Add these warm-up sets"
            onPress={() => h.onAddWarmups(we, box.sets)}
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={planned ? "Skip the warm-up sets left" : "Skip the warm-up today"}
          onPress={() => h.onWarmupSkip(we)}
          hitSlop={10}
          className="items-center justify-center w-8 h-8"
        >
          <Icon name="skip" size={20} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Warm-up options"
          onPress={() => h.onWarmupMenu(we)}
          hitSlop={10}
          className="items-center justify-center w-8 h-8"
        >
          <Icon name="more" size={20} color="#E5E5E7" />
        </Pressable>
      </View>
      {box.step && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Warm up on ${box.step.exercise.name}, change step`}
          onPress={() => h.onWarmupStep(we)}
          hitSlop={6}
          className="flex-row items-center self-start gap-1"
        >
          <P className="text-[15px]" fontFamily="Rubik-Medium" numberOfLines={1}>
            {box.step.exercise.name}
          </P>
          <Icon name="chevron-down" size={16} color="#8e8e93" />
        </Pressable>
      )}
      {planned ? (
        box.sets.map((s, i) => {
          const glow = next && i === 0;
          const glowTarget = glow
            ? warmupTarget(
                box.total - box.sets.length + 1,
                box.total,
                text(s),
                as.kind as ExerciseKind
              )
            : null;
          const row = (
            <View
              className={
                glow
                  ? "flex-row items-center gap-3 min-h-[52px] px-2.5 py-1.5 rounded-[16px]"
                  : "flex-row items-center gap-3 h-10"
              }
            >
              {/* A tap changes the set (or deletes it) for today, in an easier step's units too */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Change warm-up ${label(s)}`}
                disabled={as.kind === "distance"}
                onPress={() => h.onEditWarmup(we, i)}
                className="flex-1 flex-row items-center gap-3 self-stretch active:opacity-60"
              >
                {glow ? (
                  // The next warm-up: its target once, big, with the easy rule under it
                  <View className="flex-1 py-1">
                    <P className="text-[26px] leading-[30px] text-white" fontFamily="Rubik-Bold">
                      {glowTarget!.aim}
                    </P>
                    {chipsOf(s).length > 0 && (
                      <View className="flex-row flex-wrap items-center gap-1 mt-0.5 mb-0.5">
                        {chipsOf(s)}
                      </View>
                    )}
                    <P className="text-[14px] text-[#d1d1d6]">{glowTarget!.rule}</P>
                  </View>
                ) : (
                  <>
                    <Icon name="flame" size={18} color={WARMUP_COLOR} />
                    <P
                      className="flex-shrink text-[17px]"
                      fontFamily="Arimo-Bold"
                      numberOfLines={1}
                    >
                      {shown(s)}
                    </P>
                    {chipsOf(s)}
                    <View className="flex-1" />
                  </>
                )}
              </Pressable>
              {i === 0 && (
                // The set to ✓ next: the same big green ✓ in a light ring as a working set's
                <View
                  style={
                    glow
                      ? { borderWidth: 2, borderColor: "#86EFAC", borderRadius: 15, padding: 2 }
                      : undefined
                  }
                >
                  <RealButton
                    variant="neutral"
                    size={glow ? "pill" : "pillSm"}
                    color={glow ? NEXT_CHECK : undefined}
                    textColor={glow ? "#FFFFFF" : undefined}
                    icon="check"
                    accessibilityLabel={`Confirm warm-up ${label(s)}`}
                    onPress={() => h.onConfirmWarmup(we, s, box.sets.length === 1)}
                  />
                </View>
              )}
            </View>
          );
          return glow ? (
            // One box: the frame above already says which warm-up it is
            <View
              key={i}
              style={{
                borderWidth: 2,
                borderColor: WARMUP_COLOR,
                backgroundColor: WARMUP_FILL,
                borderRadius: 16,
              }}
            >
              {row}
            </View>
          ) : (
            <Fragment key={i}>{row}</Fragment>
          );
        })
      ) : (
        <View className="flex-row flex-wrap gap-1.5">
          {box.sets.map((s, i) => (
            <View
              key={i}
              className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-[9px] bg-[#2c2c2e]"
            >
              <P className="text-[14px]">{shown(s)}</P>
              {chipsOf(s)}
            </View>
          ))}
        </View>
      )}
      {next && then ? (
        <P className="text-[13px] text-[#a1a1a6] pl-1">
          {`Then: ${then.set} · `}
          <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: GOAL_BLUE }}>
            {then.aim}
          </P>
          {then.kg ? ` · ${then.kg}` : ""}
        </P>
      ) : null}
    </View>
  );
};

const MemberHeader = ({
  we,
  tag,
  lane,
  editable,
  h,
  onCollapse,
  bump,
  held,
  step,
  plan,
  planChip = false,
  guard,
  lock,
  target,
  activity = false,
  going = false,
  progress = false,
  strip,
  lastSettings = null,
  drill,
  restSec = we.restSec,
}: {
  we: SessionExercise;
  /** The rest its target line shows: a superset's is its last member's, which the rest timer and
   * the ⋯ plan page use, so every member shows that one */
  restSec?: number | null;
  /** A sore spot's drill: "Another", or the card with no drills left */
  drill?: DrillSwap;
  /** The settings strip (spec 26): the exercise's settings and the values it shows */
  strip?: { settings: ExerciseSetting[]; values: SetSettings };
  /** "last time notch 7", after the target line */
  lastSettings?: string | null;
  tag?: string;
  /** A superset lane's colour: the tag badge takes its tint */
  lane?: LaneColor;
  editable: boolean;
  h: CardHandlers;
  /** A duration or distance exercise: no sets or targets, just its clock */
  activity?: boolean;
  /** Its clock is running, or "paused" */
  going?: boolean | "paused";
  /** The progression bump line, while it applies and wasn't undone */
  bump?: string;
  /** The grey line where the bump would go, when a set with nothing left held it back (roadmap 35) */
  held?: string;
  /** A progression suggestion (spec 22): the green strip above the bump line */
  step?: StepStripData;
  /** The tendon plan banner, where the step strip sits (a plan's exercise never gets a step) */
  plan?: PlanBanner;
  /** A tendon plan is active on the exercise: the "Plan" chip by the name */
  planChip?: boolean;
  /** A guardrail fix's line ("60% · 2 sets, +12 kg"), while it applies and wasn't undone */
  guard?: string;
  /** "🔒 Finish the traps warm-up first", while a spot warm-up locks it (spec 2.5) */
  lock?: string;
  /** Another routine's newer target: the box, or the line after "Use" */
  target?: TargetLine;
  /** Shown on a done or skipped card that was opened, left of the actions button */
  onCollapse?: () => void;
  /** It has an earlier logged session, so the chart button has something to show */
  progress?: boolean;
}) => (
  <View className="gap-0.5" style={{ opacity: we.status === "skipped" ? 0.5 : 1 }}>
    <View className="flex-row items-center gap-2">
      {tag && (
        <View
          className="items-center justify-center px-1.5 h-6 rounded-md bg-[#3a3a39]"
          style={lane && { backgroundColor: lane.fill }}
        >
          <P
            className="text-[12px]"
            fontFamily="Rubik-SemiBold"
            style={lane && { color: lane.text }}
          >
            {tag}
          </P>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${we.exercise.name}, about this exercise`}
        onPress={() => h.onInfo(we)}
        hitSlop={6}
        className="flex-1"
      >
        <P className="text-[17px]" fontFamily="Rubik-Medium" numberOfLines={2}>
          {we.exercise.name}
          {we.status === "skipped" && " · skipped"}
          {we.status === "skipped" && <SkipWhy why={skipLabel(we.skipPain)} size={15} />}
          {/* The chevron says the name opens something */}
          <P className="text-[17px] text-[#8e8e93]"> ›</P>
        </P>
      </Pressable>
      {planChip && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit the plan of ${we.exercise.name}`}
          disabled={!(editable && h.onPlanChip)}
          onPress={() => h.onPlanChip?.(we)}
          hitSlop={8}
          className="flex-row items-center justify-center gap-0.5 px-1.5 h-6 rounded-md active:opacity-70"
          style={{ backgroundColor: "rgba(100,210,255,0.15)" }}
        >
          <P className="text-[12px]" fontFamily="Rubik-SemiBold" style={{ color: "#64d2ff" }}>
            Plan
          </P>
          {editable && h.onPlanChip && <Icon name="chevron-right" size={12} color="#64d2ff" />}
        </Pressable>
      )}
      {onCollapse && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Collapse"
          onPress={onCollapse}
          hitSlop={10}
          className="items-center justify-center w-8 h-8"
        >
          <Icon name="chevron-up" size={18} color="#8e8e93" />
        </Pressable>
      )}
      {progress && h.onProgress && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${we.exercise.name} progress`}
          onPress={() => h.onProgress?.(we)}
          hitSlop={6}
          className="items-center justify-center w-7 h-7 rounded-lg bg-[#3a3a39] active:opacity-60"
        >
          <Icon name="chart" size={16} color="#E5E5E7" />
        </Pressable>
      )}
      {editable && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${we.exercise.name} actions`}
          onPress={() => h.onMenu(we)}
          hitSlop={10}
          className="items-center justify-center w-8 h-8"
        >
          <Icon name="more" size={20} color="#E5E5E7" />
        </Pressable>
      )}
    </View>
    {drill && editable && <DrillSwapLine swap={drill} />}
    {going && <GoingLabel paused={going === "paused"} />}
    {/* Sets, target and rest only: each set row shows its own kg and bands. A goal range leads in blue */}
    {!activity && (
      <P className="text-sm text-[#a1a1a6]">
        {goalText(we.exercise.kind as ExerciseKind, we.targetMin, we.targetMax) ? (
          <>
            <P className="text-[15px]" fontFamily="Rubik-SemiBold" style={{ color: GOAL_BLUE }}>
              {goalText(we.exercise.kind as ExerciseKind, we.targetMin, we.targetMax)}
            </P>
            {` · ${formatTarget(we.exercise.kind as ExerciseKind, we.plannedSets, null, null, restSec, undefined, we.timed && we.exercise.perSide)}`}
          </>
        ) : (
          formatTarget(
            we.exercise.kind as ExerciseKind,
            we.plannedSets,
            we.targetMin,
            we.targetMax,
            restSec,
            undefined,
            we.timed && we.exercise.perSide
          )
        )}
        {lastSettings ? ` · ${lastSettings}` : null}
      </P>
    )}
    {strip && we.status !== "skipped" && (
      <SettingsStrip
        settings={strip.settings}
        values={strip.values}
        onChange={v => h.onSettings(we, v)}
        disabled={!editable}
      />
    )}
    {step && (
      <StepStrip
        step={step}
        onUse={editable ? () => h.onUseStep(we) : undefined}
        onNotYet={editable ? () => h.onStepNotYet(we) : undefined}
      />
    )}
    {plan && (
      <TendonPlanBanner
        banner={plan}
        loadStyle={we.exercise.loadStyle}
        onUse={editable && h.onPlanUse ? () => h.onPlanUse?.(we) : undefined}
        onLater={editable && h.onPlanLater ? () => h.onPlanLater?.(we) : undefined}
      />
    )}
    {bump && (
      <View className="flex-row flex-wrap items-center gap-x-2">
        <P className="text-sm" style={{ color: GREEN }}>
          {bump}
        </P>
        {editable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo the step up"
            onPress={() => h.onUndoBump(we)}
            hitSlop={8}
          >
            <P className="text-sm text-primary" fontFamily="Rubik-Medium">
              Undo
            </P>
          </Pressable>
        )}
      </View>
    )}
    {held && <P className="text-sm text-[#8e8e93]">{held}</P>}
    {guard && (
      <GuardrailLine text={guard} onUndo={editable ? () => h.onUndoGuardrail(we) : undefined} />
    )}
    {lock && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${lock}. Tap to skip the warm-up`}
        onPress={() => h.onLocked(we)}
        disabled={!editable}
        hitSlop={8}
      >
        <P className="text-sm text-[#a1a1a6]">{lock}</P>
      </Pressable>
    )}
    {target?.kind === "hint" && we.status !== "skipped" && !activity && (
      <TargetBox we={we} line={target} h={h} />
    )}
    {target?.kind === "used" && (
      <View className="flex-row flex-wrap items-center gap-x-2">
        <P className="text-sm" style={{ color: GREEN }}>
          {target.text}
        </P>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Undo the new target"
          onPress={() => h.onUndoTarget(we)}
          hitSlop={8}
        >
          <P className="text-sm text-primary" fontFamily="Rubik-Medium">
            Undo
          </P>
        </Pressable>
      </View>
    )}
    {we.note && <P className="text-sm text-[#8e8e93]">{we.note}</P>}
  </View>
);

const AddSetLink = ({ we, h }: { we: SessionExercise; h: CardHandlers }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`Add a set of ${we.exercise.name}`}
    onPress={() => h.onAddSet(we)}
    className="flex-row items-center self-start gap-1 h-9"
    hitSlop={6}
  >
    <Icon name="add" size={18} color="#0A84FF" />
    <P className="text-[15px] text-primary">Set</P>
  </Pressable>
);

/** Takes off the last set not logged yet, e.g. a planned 4th set you won't do. */
const RemoveSetLink = ({ we, onRemove }: { we: SessionExercise; onRemove: () => void }) => {
  // Squishes with a red flash, then springs back
  const press = useSharedValue(0);
  const squish = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - press.value * 0.15 }],
    // Fixed decimals: the spring overshoots below 0 and tiny values print as "7e-8", both invalid colours
    backgroundColor: `rgba(255,105,97,${(Math.max(0, press.value) * 0.18).toFixed(3)})`,
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Remove the last unlogged set of ${we.exercise.name}`}
      onPressIn={() => (press.value = withTiming(1, { duration: 80 }))}
      onPressOut={() => (press.value = withSpring(0, { damping: 9, stiffness: 260 }))}
      onPress={() => {
        press.value = withSequence(withTiming(1, { duration: 60 }), withSpring(0, { damping: 9 }));
        onRemove();
      }}
      className="self-start"
      hitSlop={6}
    >
      <Animated.View
        className="flex-row items-center gap-1 h-9 px-2 -mx-2 rounded-xl"
        style={squish}
      >
        <Icon name="remove" size={18} color="#ff6961" />
        <P className="text-[15px] text-[#ff6961]">Set</P>
      </Animated.View>
    </Pressable>
  );
};

/**
 * A square − or + button on a superset tile: tinted in its colour, it sinks and lights up while
 * pressed. A disabled one (nothing left to take off) stays in place, greyed out.
 */
const TileButton = ({
  icon,
  rgb,
  label,
  disabled = false,
  onPress,
}: {
  icon: "add" | "remove";
  /** The colour as "r,g,b" */
  rgb: string;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) => {
  const press = useSharedValue(0);
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, press.value));
    return {
      transform: [{ scale: 1 - press.value * 0.12 }],
      // Fixed decimals: tiny values would print as "7e-8", an invalid colour
      backgroundColor: disabled
        ? "rgba(255,255,255,0.04)"
        : `rgba(${rgb},${(0.15 + p * 0.25).toFixed(3)})`,
    };
  });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={() => (press.value = withTiming(1, { duration: 80 }))}
      onPressOut={() => (press.value = withSpring(0, { damping: 10, stiffness: 260 }))}
      onPress={onPress}
      hitSlop={4}
    >
      <Animated.View
        className="items-center justify-center size-[30px] rounded-[9px]"
        style={style}
      >
        <Icon name={icon} size={18} color={disabled ? "#5a5a5e" : `rgb(${rgb})`} />
      </Animated.View>
    </Pressable>
  );
};

/**
 * One timeline entry: an exercise, or a superset as one card with its rows in the order performed.
 * A done or skipped card collapses to one line until tapped.
 */
/**
 * Another routine changed this exercise's target more recently (workout/targetHint): a box offering
 * it, or, once used, a green line with Undo.
 */
export type TargetLine =
  | { kind: "hint"; text: string; down: boolean; keep: string; use: string }
  | { kind: "used"; text: string };

const TargetBox = ({
  we,
  line,
  h,
}: {
  we: SessionExercise;
  line: Extract<TargetLine, { kind: "hint" }>;
  h: CardHandlers;
}) => (
  <View
    className="gap-2 px-3 py-2.5 mt-2 rounded-xl"
    style={{ backgroundColor: line.down ? "#2f2a1a" : "#1c2a3d" }}
  >
    <P className="text-sm" style={{ color: line.down ? "#f3e2b0" : "#cfe3ff" }}>
      {line.text}
    </P>
    <View className="flex-row gap-2">
      <Pressable
        accessibilityRole="button"
        onPress={() => h.onKeepTarget(we)}
        className="items-center justify-center flex-1 h-9 rounded-[10px] bg-[#3a3a39] active:opacity-70"
      >
        <P className="text-sm text-white" fontFamily="Rubik-Medium">
          {line.keep}
        </P>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => h.onUseTarget(we)}
        className="items-center justify-center flex-1 h-9 rounded-[10px] bg-primary overflow-hidden active:opacity-70"
      >
        <LivingFace radius={10} scale={0.7} />
        <P className="text-sm text-white" fontFamily="Rubik-Medium">
          {line.use}
        </P>
      </Pressable>
    </View>
  </View>
);

const ExerciseCardView = ({
  members,
  state,
  nextSet,
  prSets,
  collapsed,
  askingSetId = null,
  reserveHint = null,
  celebrate,
  color,
  ghostsByExercise,
  settingsByExercise,
  bumpByExercise,
  heldByExercise,
  stepByExercise,
  planBannerByExercise,
  planIds,
  maxTestByExercise,
  bumpedByExercise,
  guardLineByExercise,
  lockLineByExercise,
  targetLineByExercise,
  lastByExercise,
  lastRestsByExercise,
  bandNames,
  bandsById,
  exerciseNames,
  editable,
  handlers,
  onToggle,
  onCelebrated,
  freshId = null,
  warmupByExercise,
  activityClock = null,
  exerciseGroup,
  progressIds,
  drillSwapByExercise,
  skipHint = null,
}: {
  members: SessionExercise[];
  state: CardState;
  /** The workout's set to ✓ next (sessionFlow.nextSetAt): its row glows */
  nextSet?: { memberId: string; row: number } | null;
  /** Logged sets that set a new best in this workout, by set id (livePr) */
  prSets?: Map<string, PrKind>;
  collapsed: boolean;
  /** The set whose reps-in-reserve chips are open */
  askingSetId?: string | null;
  /** The set whose "N left" chip the reserve coach mark points at, and its target (roadmap 9 ②) */
  reserveHint?: { setId: string; ref: HintRef } | null;
  celebrate: boolean;
  color: string;
  /** The planned rows per workout_exercise id: its starting rows, or the bumped ones while the
   * bump applies, with the user's unlogged edits in place */
  ghostsByExercise: Map<string, (SetDraft | null)[]>;
  /** Per workout_exercise id with settings (spec 26): its settings and the strip's values */
  settingsByExercise: Map<string, { settings: ExerciseSetting[]; values: SetSettings }>;
  /** The bump line per workout_exercise id */
  bumpByExercise: Map<string, string>;
  /** The held line per workout_exercise id: a set with nothing left held the bump back (roadmap 35) */
  heldByExercise?: Map<string, string>;
  /** The step strip per workout_exercise id, while a progression suggestion stands (spec 22) */
  stepByExercise?: Map<string, StepStripData>;
  /** The tendon plan banner per workout_exercise id: an offer, a due or held step, a reached target */
  planBannerByExercise?: Map<string, PlanBanner>;
  /** Exercise ids with an active tendon plan: their headers get the "Plan" chip */
  planIds?: ReadonlySet<string>;
  /** Per workout_exercise id, the work set index (0-based) Test now planned as the max test */
  maxTestByExercise?: Map<string, number>;
  /** Per workout_exercise id and planned row, the bump's kind on a row it stepped up, else null */
  bumpedByExercise: Map<string, (BumpKind | null)[]>;
  /** A guardrail fix's line per workout_exercise id, while it applies */
  guardLineByExercise: Map<string, string>;
  /** The 🔒 line per workout_exercise id locked behind a spot warm-up (spec 2.5) */
  lockLineByExercise?: Map<string, string>;
  /** Another routine's newer target per workout_exercise id: the box, or the line after "Use" */
  targetLineByExercise: Map<string, TargetLine>;
  /** Last time's work sets (each with its style tags) and the rest before each, per workout_exercise id */
  lastByExercise: Map<string, SetDraft[]>;
  lastRestsByExercise: Map<string, (number | null)[]>;
  /** The warm-up box per workout_exercise id, while it shows */
  warmupByExercise: Map<string, WarmupBox>;
  bandNames: Map<string, string>;
  /** Exercise names by id, for warm-ups done as an easier ladder step */
  exerciseNames: Map<string, string>;
  /** Every band by id, for the chips on the set rows */
  bandsById: Map<string, SelectEquipment>;
  editable: boolean;
  handlers: CardHandlers;
  onToggle: () => void;
  onCelebrated: () => void;
  /** The workout_exercise that just got a row with + Set: its last row glows */
  freshId?: string | null;
  /** The running activity clock, whichever card it belongs to */
  activityClock?: ActivityClock | null;
  /** The exercise group frame this card sits in (spec 20); none for a card outside a group */
  exerciseGroup?: CardGroup;
  /** Exercise ids with an earlier logged session: their headers get the chart button */
  progressIds?: ReadonlySet<string>;
  /** Per workout_exercise id, a sore spot's drill with nothing logged: "Another" or none left */
  drillSwapByExercise?: Map<string, DrillSwap>;
  /** The swipe-to-skip hint, when its row is on this card: only that member's row shows it */
  skipHint?: SkipHintTarget | null;
}) => {
  /** The rows − Set (or round −, one per lane) is sliding out, as "memberId:rowIndex" */
  const [leaving, setLeaving] = useState<string[]>([]);
  /**
   * The lanes round + just added to. The screen marks only one exercise fresh, so the others glow
   * along while that one (`last`) is the fresh one.
   */
  const [roundFresh, setRoundFresh] = useState<{ ids: string[]; last: string } | null>(null);
  /** The card's height, held while a leaving row's space closes, so the background shrinks after */
  const [hold, setHold] = useState<number | null>(null);
  const cardHeight = useRef(0);
  const group = members.length > 1 ? members[0].supersetGroup : null;
  // A member a guardrail skipped (spec 5), for the collapsed line's Undo
  const guardSkipped = members.find(m => routineCounts(m).guardrailSkip);
  // A lone duration or distance exercise: a clock in place of set rows (a superset keeps its rows)
  const activity =
    !group && isActivity(members[0].exercise.kind, members[0].timed) ? members[0] : null;
  const clock = activity && activityClock?.workoutExerciseId === activity.id ? activityClock : null;
  const tagOf = (we: SessionExercise) =>
    group ? `${group}${members.findIndex(m => m.id === we.id) + 1}` : undefined;
  const ghostsOf = (we: SessionExercise) => ghostsByExercise.get(we.id) ?? [];
  const rowsOf = (we: SessionExercise) => exerciseRows(we.sets, ghostsOf(we).length);
  const ghostFor = (we: SessionExercise, row: CardRow) => {
    if (row.ghostIndex == null) return null;
    const ghosts = ghostsOf(we);
    return ghosts[row.ghostIndex] ?? ghosts.at(-1) ?? null;
  };
  // Follows ghostFor: a row past the planned ones repeats the last
  const bumpedFor = (we: SessionExercise, row: CardRow) => {
    if (row.ghostIndex == null) return null;
    const kinds = bumpedByExercise.get(we.id) ?? [];
    return kinds[row.ghostIndex] ?? kinds.at(-1) ?? null;
  };

  const rowsCache = new Map(members.map(m => [m.id, rowsOf(m)]));
  // A superset rests after its last member, which keeps the group's rest (as the workout screen's
  // restTarget): undefined outside a superset
  const groupRest = group
    ? [...members].sort((a, b) => a.position - b.position).at(-1)?.restSec
    : undefined;

  const order = group
    ? supersetOrder(
        group,
        members.map(m => ({
          id: m.id,
          rows: rowsCache.get(m.id)!.length,
          warmups: m.sets.filter(s => s.warmup).length,
        }))
      )
    : null;
  // The superset's round in progress, for its round label
  const next = order ? nextRow(order, members) : null;
  const rounds = roundCount(
    members.map(m => ({
      rows: rowsCache.get(m.id)!.length,
      warmups: m.sets.filter(s => s.warmup).length,
    }))
  );
  // Round − and + work on the exercises still in the workout, as the per-exercise − + did
  const roundMembers = members.map(m => ({
    id: m.id,
    skipped: m.status === "skipped",
    ghostCount: ghostsOf(m).length,
    unlogged: rowsCache.get(m.id)!.some(r => !r.confirmed),
  }));
  const removals = roundRemovals(roundMembers);
  /** A logged work set's planned row, as ✓ would have saved it (see SetRow's ✓) */
  const targetFor = (we: SessionExercise, row: CardRow) => {
    const set = row.confirmed ? we.sets[row.index] : undefined;
    if (!set || set.warmup) return null;
    // Logged work sets hold the first planned rows, in order
    const work = we.sets.slice(0, row.index).filter(s => !s.warmup).length;
    const ghosts = ghostsOf(we);
    if (work >= ghosts.length) return null;
    const kind = we.exercise.kind as ExerciseKind;
    return confirmDraft(
      ghosts[work],
      kind,
      we.exercise.perSide,
      we.targetMin,
      we.targetMax,
      we.timed
    );
  };
  const isFresh = (we: SessionExercise, row: CardRow) =>
    row.index === rowsCache.get(we.id)!.length - 1 &&
    (we.id === freshId ||
      (freshId != null && roundFresh?.last === freshId && roundFresh.ids.includes(we.id)));
  const keyOf = (memberId: string, row: number) => `${memberId}:${row}`;
  const isLeaving = (we: SessionExercise, row: CardRow) =>
    leaving.includes(keyOf(we.id, row.index));
  const totalRows = [...rowsCache.values()].reduce((n, rows) => n + rows.length, 0);
  // The set is gone: let the card go, and its background glides to the new height
  useEffect(() => {
    setLeaving([]);
    setHold(null);
  }, [totalRows]);
  /**
   * − Set takes off the last row in three steps: it slides out, its space closes so what is below
   * rises into it, then the set is deleted and the card's background shrinks.
   */
  const removeSets = (list: { we: SessionExercise; sets: number }[], remove: () => void) => {
    setHold(cardHeight.current);
    setLeaving(list.map(({ we }) => keyOf(we.id, rowsCache.get(we.id)!.length - 1)));
    setTimeout(remove, ROW_OUT_MS + ROW_SHUT_MS);
    // If the delete never happened (another action was still running), put everything back
    setTimeout(() => {
      setLeaving([]);
      setHold(null);
    }, 2000);
  };
  const removeSet = (we: SessionExercise, sets: number) =>
    removeSets([{ we, sets }], () => handlers.onRemoveSet(we, sets));
  const byId = (id: string) => members.find(m => m.id === id)!;
  const removeRound = () => {
    const list = removals.map(r => ({ we: byId(r.id), sets: r.sets }));
    removeSets(list, () => handlers.onRemoveRound(list));
  };
  const addRound = () => {
    const adds = roundAdds(roundMembers);
    if (!adds.length) return;
    setRoundFresh({ ids: adds, last: adds.at(-1)! });
    handlers.onAddRound(adds.map(byId));
  };

  const lastSettingsOf = (we: SessionExercise) => {
    const strip = settingsByExercise.get(we.id);
    if (!strip) return null;
    return lastTimeText(
      strip.settings,
      (lastByExercise.get(we.id) ?? []).map(d => d.settings)
    );
  };
  const header = (we: SessionExercise, i: number, lane?: LaneColor) => (
    <MemberHeader
      we={we}
      restSec={groupRest !== undefined ? groupRest : we.restSec}
      tag={tagOf(we)}
      lane={lane}
      editable={editable}
      h={handlers}
      bump={bumpByExercise.get(we.id)}
      held={heldByExercise?.get(we.id)}
      step={stepByExercise?.get(we.id)}
      plan={planBannerByExercise?.get(we.id)}
      planChip={!!planIds?.has(we.exerciseId)}
      guard={guardLineByExercise.get(we.id)}
      lock={lockLineByExercise?.get(we.id)}
      target={editable ? targetLineByExercise.get(we.id) : undefined}
      onCollapse={state !== "open" && i === 0 ? onToggle : undefined}
      activity={!!activity}
      going={!clock ? false : clock.pausedAt != null ? "paused" : true}
      progress={!!progressIds?.has(we.exerciseId)}
      strip={settingsByExercise.get(we.id)}
      lastSettings={lastSettingsOf(we)}
      drill={drillSwapByExercise?.get(we.id)}
    />
  );
  const boxOf = (we: SessionExercise) =>
    editable && we.status !== "skipped" ? warmupByExercise.get(we.id) : undefined;
  // While its warm-up box shows, the exercise's next set is the box's first warm-up set
  const warmupNext = (we: SessionExercise) =>
    editable && nextSet?.memberId === we.id && !!boxOf(we)?.sets.length;
  const warmup = (we: SessionExercise) => {
    const box = boxOf(we);
    return box ? (
      <WarmupBoxView
        we={we}
        box={box}
        bandNames={bandNames}
        bandsById={bandsById}
        h={handlers}
        next={warmupNext(we)}
        then={thenLineFor(we)}
      />
    ) : null;
  };
  /** The next box's target for a work row: what to do, why, and what that set did before */
  const nextTargetFor = (we: SessionExercise, rowIndex: number) => {
    if (activity || we.timed) return null;
    const work = workRowOf(we.sets, ghostsOf(we), rowIndex);
    if (!work) return null;
    return nextSetTarget({
      kind: we.exercise.kind as ExerciseKind,
      targetMin: we.targetMin,
      targetMax: we.targetMax,
      ghost: work.ghost,
      addedKg: we.exercise.loadStyle === "bodyweight",
      plan: !!planIds?.has(we.exerciseId),
      setNo: work.setNo,
      setCount: work.setCount,
      last: (lastByExercise.get(we.id) ?? [])[work.setNo - 1] ?? null,
    });
  };
  /** Under the warm-up box: the first work set after it ("Then: Set 1 · 8–10 reps · +10 kg") */
  const thenLineFor = (we: SessionExercise) => {
    const first = rowsCache.get(we.id)?.find(r => r.label !== "W" && !r.confirmed);
    const t = first ? nextTargetFor(we, first.index) : null;
    if (!t) return null;
    // "Next · Set 1 of 3 · +10 kg" → "Then: Set 1 · 8–10 reps · +10 kg"
    const [, setPart, kgPart] = t.head.split(" · ");
    return { set: setPart.replace(/ of \d+$/, ""), aim: t.aim, kg: kgPart || undefined };
  };
  /** An open plan row's rep range ("8–10"), past the next set (whose box says it already) */
  const planRangeFor = (we: SessionExercise, row: CardRow) =>
    planIds?.has(we.exerciseId) &&
    we.exercise.kind === "reps" &&
    !row.confirmed &&
    row.label !== "W" &&
    !isNextRow(we, row)
      ? (planRange(we.targetMin, we.targetMax)?.text ?? null)
      : null;
  /** The workout's next set, when it is this row (not the warm-up box's) */
  const isNextRow = (we: SessionExercise, row: CardRow) =>
    editable && nextSet?.memberId === we.id && nextSet.row === row.index && !warmupNext(we);
  /**
   * Above the workout's next set: its goal with the kg, then what that set reached last time, so
   * the goal stays in sight however many sets are done (goalBar/nextSetGoal)
   */
  const goalLineFor = (we: SessionExercise, row: CardRow) => {
    const isNext = editable && nextSet?.memberId === we.id && nextSet.row === row.index;
    // While the warm-up box holds the next set, its Then line says what set 1 is
    if (!isNext || warmupNext(we) || row.label === "W" || activity || we.timed) return null;
    const line = nextSetGoal({
      kind: we.exercise.kind as ExerciseKind,
      targetMin: we.targetMin,
      targetMax: we.targetMax,
      kg: ghostFor(we, row)?.segments[0]?.loadKg ?? null,
      addedKg: we.exercise.loadStyle === "bodyweight",
      last: (lastByExercise.get(we.id) ?? [])[Number(row.label) - 1] ?? null,
    });
    if (!line.goal && !line.last) return null;
    return (
      <P className="text-sm pl-1 pt-1" numberOfLines={2}>
        {line.goal && (
          <P className="text-sm" fontFamily="Rubik-SemiBold" style={{ color: GOAL_BLUE }}>
            {line.goal}
          </P>
        )}
        {line.last && (
          <P className="text-sm text-[#8e8e93]">{`${line.goal ? " · " : ""}${line.last}`}</P>
        )}
      </P>
    );
  };
  /** An exercise's set rows; in a superset lane each is labelled with its round ("R2") */
  const rows = (we: SessionExercise, inLane: boolean) => (
    // Rows already there when the card opens or closes don't animate; added and removed ones do
    <LayoutAnimationConfig skipEntering skipExiting>
      <View className="gap-1.5">
        {rowsCache.get(we.id)!.map((row, _, all) => {
          const test =
            !row.confirmed &&
            row.label !== "W" &&
            maxTestByExercise?.get(we.id) === Number(row.label) - 1
              ? nextTargetFor(we, row.index)
              : null;
          const next = test
            ? null
            : isNextRow(we, row) && row.label !== "W"
              ? nextTargetFor(we, row.index)
              : null;
          const motion = (
            <RowMotion fresh={isFresh(we, row)} leaving={isLeaving(we, row)}>
              <SetRow
                we={we}
                row={row}
                ghost={ghostFor(we, row)}
                target={targetFor(we, row)}
                lastWork={lastByExercise.get(we.id) ?? []}
                lastRests={lastRestsByExercise.get(we.id) ?? []}
                round={inLane ? `R${row.label}` : undefined}
                // The workout's next set glows; in a superset it hops between lanes in round order
                outlined={
                  editable &&
                  nextSet?.memberId === we.id &&
                  nextSet.row === row.index &&
                  !warmupNext(we)
                }
                pr={row.confirmed ? prSets?.get(we.sets[row.index]?.id) : null}
                bandNames={bandNames}
                bandsById={bandsById}
                exerciseNames={exerciseNames}
                editable={editable && we.status !== "skipped"}
                checkable={row.index === all.find(r => !r.confirmed)?.index}
                bumped={bumpedFor(we, row)}
                planRange={planRangeFor(we, row)}
                reserveRef={
                  reserveHint && we.sets[row.index]?.id === reserveHint.setId
                    ? reserveHint.ref
                    : undefined
                }
                asking={row.confirmed && !!askingSetId && we.sets[row.index]?.id === askingSetId}
                skipHint={
                  skipHint?.weId === we.id && skipHint.rowIndex === row.index ? skipHint : null
                }
                settings={settingsByExercise.get(we.id)?.settings}
                stripValues={settingsByExercise.get(we.id)?.values}
                h={handlers}
              />
            </RowMotion>
          );
          // The next set sits in its box: the target to follow above its row and ✓
          return test ? (
            <NextBox
              key={row.index}
              target={maxTestTarget(test)}
              color={TEST_BLUE}
              fill={TEST_BOX_FILL}
            >
              {motion}
            </NextBox>
          ) : next ? (
            <NextBox
              key={row.index}
              target={next}
              color={NEXT_GREEN}
              fill={NEXT_BOX_FILL}
              aimColor={GOAL_BLUE}
            >
              {motion}
            </NextBox>
          ) : (
            <Fragment key={row.index}>
              {goalLineFor(we, row)}
              {motion}
            </Fragment>
          );
        })}
      </View>
    </LayoutAnimationConfig>
  );

  return (
    <View>
      {exerciseGroup?.first && (
        <GroupFrameTop name={exerciseGroup.name} count={exerciseGroup.count} />
      )}
      <View className="flex-row">
        <Gutter state={state} color={color} celebrate={celebrate} onCelebrated={onCelebrated} />
        <Animated.View
          layout={CARD_GLIDE}
          className={exerciseGroup ? "flex-1 ml-1" : "flex-1 pb-3 pl-1"}
          style={exerciseGroup && groupFrameSide(exerciseGroup.last)}
        >
          {collapsed ? (
            // Each state fades in while the list glides to the new height (see the workout screen)
            <Animated.View
              key="collapsed"
              entering={FadeIn.duration(300).delay(120)}
              exiting={FadeOut.duration(180)}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Opens the exercise"
                onPress={onToggle}
                className="flex-row items-center gap-2 px-4 h-12 rounded-[18px] bg-[#222221]"
              >
                <P
                  className={state === "skipped" ? "flex-1 text-[#8e8e93]" : "flex-1 text-[16px]"}
                  fontFamily="Rubik-Medium"
                  numberOfLines={1}
                >
                  {summaryLine(
                    members.map(m => ({
                      name: m.exercise.name,
                      kind: m.exercise.kind as ExerciseKind,
                      status: m.status,
                      sets: m.sets.map(s => ({ ...toDraft(s), skipped: s.skipped })),
                      skip: skipLabel(m.skipPain)?.text,
                    }))
                  )}
                </P>
                {/* A guardrail's skip can be undone without opening the card (the line gets cut short) */}
                {editable && guardSkipped && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Undo skipping ${guardSkipped.exercise.name}`}
                    onPress={() => handlers.onUndoGuardrail(guardSkipped)}
                    hitSlop={8}
                  >
                    <P className="text-sm text-primary" fontFamily="Rubik-Medium">
                      Undo
                    </P>
                  </Pressable>
                )}
                <Icon name="chevron-down" size={18} color="#8e8e93" />
              </Pressable>
            </Animated.View>
          ) : (
            <Animated.View
              key="open"
              entering={FadeIn.duration(300).delay(120)}
              exiting={FadeOut.duration(180)}
              layout={CARD_GLIDE}
              onLayout={e => (cardHeight.current = e.nativeEvent.layout.height)}
              className="gap-3 p-4 rounded-[18px] bg-[#222221]"
              style={[
                cardLift,
                hold != null && { minHeight: hold },
                // A running activity's card is outlined in green
                clock && { borderWidth: 2, borderColor: ACTIVITY_GREEN, padding: 14 },
              ]}
            >
              {group ? (
                <>
                  {/* One lane per exercise, in group order: its header, warm-up and sets together */}
                  <View className="gap-4">
                    {members.map((we, i) => {
                      const lane = laneColor(i);
                      return (
                        <View key={we.id} className="gap-2 pl-3">
                          <View
                            className="absolute top-0 bottom-0 left-0 rounded-full"
                            style={{
                              width: 3,
                              backgroundColor: lane.line,
                              opacity: we.status === "skipped" ? 0.5 : 1,
                            }}
                          />
                          {header(we, i, lane)}
                          {warmup(we)}
                          {rows(we, true)}
                        </View>
                      );
                    })}
                  </View>
                  {editable && (
                    // Changes every lane at once, so the exercises keep doing the same rounds
                    <View className="flex-row items-center gap-1.5 pl-3">
                      <P
                        className="flex-1 text-[14px]"
                        fontFamily="Rubik-Medium"
                        style={{ color: ROUND_GREY }}
                      >
                        {roundLabel(next?.round ?? null, rounds)}
                      </P>
                      <TileButton
                        icon="remove"
                        rgb="255,105,97"
                        label="Remove the last unlogged set of each exercise"
                        disabled={!removals.length}
                        onPress={removeRound}
                      />
                      <TileButton
                        icon="add"
                        rgb="10,132,255"
                        label="Add a round, one set of each exercise"
                        disabled={!roundAdds(roundMembers).length}
                        onPress={addRound}
                      />
                    </View>
                  )}
                </>
              ) : (
                <>
                  {members.map((we, i) => (
                    <React.Fragment key={we.id}>
                      {header(we, i)}
                      {warmup(we)}
                    </React.Fragment>
                  ))}
                  {activity && activity.status !== "skipped" && (
                    <ActivityPanel
                      we={activity}
                      clock={clock}
                      editable={editable}
                      onStart={startedAt => handlers.onActivityStart(activity, startedAt)}
                      onPause={() => handlers.onActivityPause(activity)}
                      onResume={() => handlers.onActivityResume(activity)}
                      onEnd={() => handlers.onActivityEnd(activity)}
                      onEdit={(setId, draft) => handlers.onOpenRow(activity, { setId, draft })}
                    />
                  )}
                  {!activity && rows(members[0], false)}
                </>
              )}
              {editable && !group && !activity && (
                <View className="flex-row items-start gap-4">
                  {members
                    .filter(m => m.status !== "skipped")
                    .map(m => {
                      const ghostCount = ghostsOf(m).length;
                      // Only with an unlogged set to take off, and never the last planned one
                      const removable =
                        ghostCount > 1 && (rowsCache.get(m.id) ?? []).some(r => !r.confirmed);
                      return (
                        <React.Fragment key={m.id}>
                          <AddSetLink we={m} h={handlers} />
                          {removable && (
                            <RemoveSetLink we={m} onRemove={() => removeSet(m, ghostCount - 1)} />
                          )}
                          {m.timed && (
                            <>
                              <View className="flex-1" />
                              <TimeStepper
                                name={m.exercise.name}
                                onShift={delta => handlers.onShiftSeconds(m, delta)}
                              />
                            </>
                          )}
                        </React.Fragment>
                      );
                    })}
                </View>
              )}
            </Animated.View>
          )}
        </Animated.View>
      </View>
    </View>
  );
};

/**
 * Memoized: the workout screen draws again on every reload and tap, and with every card's rows
 * that took seconds. A card draws again only when what it shows changes (cardPropsEqual), so the
 * screen hands it stable handlers.
 */
export const ExerciseCard = React.memo(ExerciseCardView, cardPropsEqual);

const GROUP_BORDER = "rgba(191,90,242,0.45)";
const GROUP_TINT = "rgba(191,90,242,0.07)";

/** A group frame's sides around one card; the frame's last card closes it below */
const groupFrameSide = (last: boolean) => ({
  backgroundColor: GROUP_TINT,
  borderColor: GROUP_BORDER,
  borderLeftWidth: 1.5,
  borderRightWidth: 1.5,
  borderBottomWidth: last ? 1.5 : 0,
  borderBottomLeftRadius: last ? 22 : 0,
  borderBottomRightRadius: last ? 22 : 0,
  paddingHorizontal: 6,
  paddingBottom: last ? 6 : 12,
  marginBottom: last ? 12 : 0,
});

/**
 * The top of an exercise group's frame (spec 20), above its first card: the routine editor's
 * purple frame (templates/GroupBlock) with only the name, since a workout doesn't edit groups.
 * The timeline runs on past it in the gutter.
 */
const GroupFrameTop = ({ name, count }: { name: string; count: number }) => (
  <View className="flex-row">
    <View style={{ width: GUTTER }}>
      <View
        className="absolute bottom-0 top-0 bg-[#3a3a39]"
        style={{ left: GUTTER / 2 - 1, width: 2 }}
      />
    </View>
    <View
      className="flex-1 flex-row items-center gap-2 ml-1"
      style={{
        backgroundColor: GROUP_TINT,
        borderColor: GROUP_BORDER,
        borderTopWidth: 1.5,
        borderLeftWidth: 1.5,
        borderRightWidth: 1.5,
        borderTopLeftRadius: 22,
        borderTopRightRadius: 22,
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 8,
      }}
    >
      <Icon name="group" size={18} />
      <P className="flex-1 text-[13px] text-[#a1a1a6]" numberOfLines={1}>
        <P className="text-[15px] text-white" fontFamily="Rubik-SemiBold">
          {name}
        </P>
        {` · ${count} ${count === 1 ? "exercise" : "exercises"}`}
      </P>
    </View>
  </View>
);

/** The dashed "+ Exercise" row at the end of the timeline. */
/** A row with no ghost shows the strip's values, as ✓ saves them on a new work set */
const withStripValues = (draft: SetDraft, values: SetSettings | undefined): SetDraft =>
  values && Object.keys(values).length ? { ...draft, settings: values } : draft;

export const AddExerciseRow = ({ onPress }: { onPress: () => void }) => (
  <View className="flex-row">
    <View style={{ width: GUTTER }}>
      <View
        className="absolute top-0 bg-[#3a3a39]"
        style={{ left: GUTTER / 2 - 1, width: 2, height: DOT_TOP }}
      />
    </View>
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center justify-center flex-1 gap-2 ml-1 h-12 rounded-[18px] border-2 border-dashed border-[#48484a]"
    >
      <Icon name="add" size={18} color="#E5E5E7" />
      <P className="text-base" fontFamily="Rubik-Medium">
        Exercise
      </P>
    </Pressable>
  </View>
);

/** A small dashed key for the Warm-up's add row */
const WarmupAddKey = ({
  title,
  label,
  onPress,
}: {
  title: string;
  label: string;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    className="flex-row items-center gap-1.5 px-3 h-9 rounded-[14px] border-[1.5px] border-dashed border-[#48484a]"
  >
    <Icon name="add" size={16} color="#FF9F0A" />
    <P className="text-[14px] text-[#d1d1d6]" fontFamily="Rubik-Medium">
      {title}
    </P>
  </Pressable>
);

/**
 * The end of the Warm-up section: + Exercise (the picker, into Warm-up) and + Ready warm-ups
 * (their sheet), there however full the Warm-up is.
 */
export const WarmupAddRow = ({
  onExercise,
  onReady,
}: {
  onExercise: () => void;
  onReady: () => void;
}) => (
  <View className="flex-row pb-3">
    <View style={{ width: GUTTER }}>
      <View
        className="absolute bottom-0 top-0 bg-[#3a3a39]"
        style={{ left: GUTTER / 2 - 1, width: 2 }}
      />
    </View>
    <View className="flex-row flex-wrap flex-1 gap-2 ml-1">
      <WarmupAddKey title="Exercise" label="Add an exercise to the warm-up" onPress={onExercise} />
      <WarmupAddKey title="Ready warm-ups" label="Add a ready warm-up" onPress={onReady} />
    </View>
  </View>
);
