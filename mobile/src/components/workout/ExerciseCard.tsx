import { Icon } from "../ui/Icon";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  withDelay,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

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
import type { ExerciseKind, LoadStyle, SelectEquipment } from "../../db/types";
import type { SessionExercise } from "../../db/workoutSession";
import { toDraft } from "../../db/workoutSession";
import { formatSet, splitLeadingReps, splitSideReps, splitSideTime } from "../../workout/formatSet";
import { formatSeconds, formatTarget } from "../../workout/formatTarget";
import { goalBar, goalText } from "../../workout/goalBar";
import type { CardGroup } from "../../workout/groupRuns";
import { skipLabel, type SkipLabel } from "../../workout/pain";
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
  isRoundOpen,
  syncRounds,
  toggleRound,
  type RoundsState,
} from "../../workout/supersetRounds";
import { SetPop } from "../achievements/SetPop";
import {
  CardRow,
  CardState,
  exerciseRows,
  nextRow,
  summaryLine,
  supersetOrder,
} from "../../workout/sessionFlow";
import type { BumpKind } from "../../workout/progression";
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
import { Lip } from "../ui/Lip";
import { cardLift, RealButton } from "../ui/RealButton";
import { ActivityPanel, ACTIVITY_GREEN, GoingLabel } from "./ActivityPanel";
import { BandChip } from "./BandChip";
import { isActivity, type ActivityClock } from "../../workout/activityClock";
import { Confetti } from "./Confetti";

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
  onMenu: (we: SessionExercise) => void;
  /** Tap the name: the exercise's info page */
  onInfo: (we: SessionExercise) => void;
  onDeleteSet: (setId: string) => void;
  /** Tap the "rested" line (or "+ rest") above a logged set: change its rest by hand */
  onEditRest: (set: { id: string; number: number; restSec: number | null }) => void;
  /** Swipe the next open row: skips that set this once */
  onSkipSet: (we: SessionExercise) => void;
  /** Tap the green ✓ of the latest set: back to unconfirmed, for a set confirmed by mistake */
  onUndoSet: (we: SessionExercise, setId: string) => void;
  /** Hold on a confirmed set: quick tags and a note */
  onNote: (setId: string) => void;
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
  /** Undo on a guardrail fix's line: this exercise's part of the fixes goes (spec 2.2) */
  onUndoGuardrail: (we: SessionExercise) => void;
  /** Tap the 🔒 line of an exercise locked behind a spot warm-up: asks to skip the warm-up */
  onLocked: (we: SessionExercise) => void;
  /** − / + on a timed card: its sets not done yet move by `delta` seconds, today and in the routine */
  onShiftSeconds: (we: SessionExercise, delta: number) => void;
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
  /** A duration or distance exercise's clock (see ActivityPanel); `startedAt` when set by hand */
  onActivityStart: (we: SessionExercise, startedAt?: number) => void;
  onActivityPause: (we: SessionExercise) => void;
  onActivityResume: (we: SessionExercise) => void;
  onActivityEnd: (we: SessionExercise) => void;
};

const GOAL_BLUE = "#64D2FF";
/** As wide as the grey ✓ button (an icon-only pillSm is square, 36), so the tag button lines up */
const CHECK_SLOT = 36;
const WARMUP_COLOR = "#FF9F0A";
/** The line under a logged set that fell short of its planned row */
const MISSED_ORANGE = "#FF9F0A";
/** The current superset round's heading */
const ROUND_BLUE = "#0A84FF";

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

const KgText = ({ text, trend }: { text: string; trend: Trend | null | undefined }) => {
  const parts = trend ? splitKg(text) : null;
  if (!parts) return <>{text}</>;
  return (
    <>
      {parts.before}
      <P style={trendStyle(trend)} fontFamily="Arimo-Bold">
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
  name,
  why,
  onUndo,
}: {
  label: string;
  tag?: string;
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
        accessibilityLabel={`Undo skipping ${tag ?? `set ${label}`}`}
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
  name,
  outlined,
  color,
  bandNames,
  bandsById,
  exerciseNames,
  editable,
  bumped = null,
  target = null,
  h,
}: {
  we: SessionExercise;
  row: CardRow;
  ghost: SetDraft | null;
  /** A logged work set's planned row as it showed before ✓, for the missed-target line */
  target?: SetDraft | null;
  /** Last time's work sets (each with its style tags) and the rest before each, to colour this set against */
  lastWork: SetDraft[];
  lastRests: (number | null)[];
  tag?: string;
  /** A superset row's exercise name, small above the numbers, so A1 needn't be looked up */
  name?: string;
  outlined: boolean;
  color: string;
  bandNames: Map<string, string>;
  bandsById: Map<string, SelectEquipment>;
  /** Exercise names by id, for a warm-up done as an easier ladder step */
  exerciseNames: Map<string, string>;
  editable: boolean;
  /** What the progression bump stepped up on this row, if it did: that value shows green */
  bumped?: BumpKind | null;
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
    (editable ? confirmDraft(null, kind, we.exercise.perSide, we.targetMin, we.targetMax) : null);
  // The bands show as chips after the text, so the text leaves them out
  const text = shown
    ? formatSet(
        shown.segments.map(s => ({ ...s, bands: [] })),
        kind,
        loadStyle,
        bandNames
      )
    : "—";
  const fullText = shown ? formatSet(shown.segments, kind, loadStyle, bandNames) : "—";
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
  const warmupRow = row.label === "W";

  // A logged work set against the same set number last time
  const workIndex =
    set && !set.warmup ? we.sets.slice(0, row.index).filter(s => !s.warmup).length : null;
  const lastSet = workIndex != null ? lastWork[workIndex] : undefined;
  // Done another way than last time (Slow, Paused...): the numbers don't compare, so no colours
  const otherStyle = !!set && !!lastSet && !sameStyle(parseSetTags(set.tags).tags, lastSet.style);
  const trend = set && lastSet && !otherStyle ? compareSet(toDraft(set), lastSet, kind) : null;
  const sideTrend =
    sideReps && set && lastSet && !otherStyle ? compareSides(toDraft(set), lastSet, kind) : null;
  // All the kg came off: no kg in the text to colour red, so say how much is gone
  const kgDrop =
    set && trend?.load === "worse" && !splitKg(text) ? kgDropText(toDraft(set), lastSet) : null;
  // An unconfirmed row the bump stepped up shows the stepped value green: the kg, the seconds, or
  // the band chips (with no band left after the lightest, the main number instead)
  const bump = set ? null : bumped;
  const loadTrend = bump === "kg" ? "better" : trend?.load;
  const greenChips = bump === "band" && chips.length > 0;
  const greenNumber = bump === "time" || (bump === "band" && chips.length === 0);
  const restToday = workIndex != null ? (restsBefore(we.sets)[workIndex] ?? null) : null;
  // Fell short of what the row showed before ✓ (last time's set is the red above, not this)
  const missed =
    set && target && workIndex != null
      ? missedTargetText(target, toDraft(set), kind, loadStyle, bandNames)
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

  // A small pop from the ✓ when this row's set is logged now (not for sets logged before opening)
  const [burst, setBurst] = useState(0);
  const loggedId = useRef(set?.id);
  useEffect(() => {
    if (set && !set.skipped && !loggedId.current) setBurst(b => b + 1);
    loggedId.current = set?.id;
  }, [set?.id]);

  if (set?.skipped)
    return (
      <SkippedRow
        label={row.label}
        tag={tag}
        name={name}
        why={skipLabel(set.skipPain)}
        onUndo={editable ? () => h.onDeleteSet(set.id) : undefined}
      />
    );
  // Only the next open row can be skipped: a skip takes the exercise's next set's place
  const skippable = !set && editable && row.index === we.sets.length;

  // The goal bar on the row's bottom edge (work sets only): a warm-up isn't aiming at the goal
  const bar = warmupRow ? null : goalBar(kind, we.targetMin, we.targetMax, set ? draft : null);

  const body = (
    <View
      className="px-2 rounded-xl bg-[#2c2c2b] overflow-hidden"
      style={{
        borderWidth: 2,
        borderColor: outlined ? color : "transparent",
        paddingBottom: bar ? 4 : 0,
      }}
    >
      <View
        className={
          name ? "flex-row items-center gap-3 min-h-14" : "flex-row items-center gap-3 min-h-12"
        }
      >
        <View className="items-center w-8">
          {tag ? (
            <View className="items-center justify-center px-1.5 h-6 rounded-md bg-[#3a3a39]">
              <P className="text-[12px]" fontFamily="Rubik-SemiBold">
                {tag}
              </P>
            </View>
          ) : (
            <View className="items-center">
              {warmupRow ? (
                <Icon name="flame" size={20} color={WARMUP_COLOR} accessibilityLabel="Warm-up" />
              ) : (
                <P className="text-[#8e8e93] leading-[19px]" fontFamily="Rubik-Medium">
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
          accessibilityLabel={`${tag ?? `Set ${row.label}`}: ${fullText}, edit`}
          disabled={!editable}
          onPress={() =>
            h.onOpenRow(we, {
              setId: set?.id,
              ghostIndex: set ? undefined : (row.ghostIndex ?? undefined),
              draft,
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
            <P
              className={
                set
                  ? "flex-shrink text-[17px] text-white"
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
                    style={greenNumber ? { color: GREEN } : trendStyle(trend?.reps)}
                    fontFamily="Arimo-Bold"
                  >
                    {reps.count}
                  </P>
                  <P className="text-[13px] text-[#8e8e93]"> reps</P>
                  <KgText text={reps.rest} trend={loadTrend} />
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
                      style={greenNumber ? { color: GREEN } : undefined}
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
              ) : (
                <KgText text={text} trend={loadTrend} />
              )}
              {kgDrop ? (
                <P className="text-[13px]" style={trendStyle("worse")}>
                  {` ${kgDrop}`}
                </P>
              ) : null}
              {otherStyle ? <P className="text-[13px] text-[#8e8e93]"> · different style</P> : null}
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
            accessibilityLabel={`Tag or note for ${tag ?? `set ${row.label}`}`}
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
            accessibilityLabel={`Undo ${tag ?? `set ${row.label}`}`}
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
          // Grey until done: only a confirmed set turns green
          <RealButton
            variant="neutral"
            size="pillSm"
            icon="check"
            accessibilityLabel={`Confirm ${tag ?? `set ${row.label}`}`}
            onPress={() =>
              // A run needs its own km and time, so ✓ opens the editor instead of copying last time
              kind === "distance"
                ? h.onOpenRow(we, { draft })
                : h.onConfirmGhost(
                    we,
                    confirmDraft(ghost, kind, we.exercise.perSide, we.targetMin, we.targetMax)
                  )
            }
          />
        ) : null}
      </View>
      {labels.length > 0 || note ? (
        // Under the set, lined up with its text: coloured tags, then the note; tap to change them
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit tags and note"
          disabled={!openNote}
          onPress={openNote}
          className="flex-row flex-wrap items-center gap-1.5 pb-2.5 pl-11 -mt-1"
        >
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
      {bar && <GoalBar zoneStart={bar.zoneStart} fill={bar.fill} />}
    </View>
  );

  const content = skippable ? (
    <ReanimatedSwipeable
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
      {content}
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
 * A superset round's heading. Open: "Round 2" over its rows with a line to the edge, blue for the
 * current round, green with a ✓ once all are logged. Folded: one row, green-tinted "✓ Round 1 ›"
 * when done, grey "Round 3 ›" when still to come. Tapping either flips it.
 */
const RoundHeader = ({
  round,
  first,
  done,
  current,
  open,
  onToggle,
}: {
  round: number;
  first: boolean;
  done: boolean;
  current: boolean;
  open: boolean;
  onToggle: () => void;
}) => {
  const tint = current ? ROUND_BLUE : done ? GREEN : "#8e8e93";
  const a11y = `Round ${round}${done ? ", done" : current ? ", now" : ""}`;
  if (!open)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={a11y}
        accessibilityHint="Shows the round's sets"
        onPress={onToggle}
        className="flex-row items-center gap-2 px-3 h-10 rounded-xl active:opacity-70"
        style={{ backgroundColor: done ? `${GREEN}1F` : "#2c2c2b" }}
      >
        {done && <Icon name="check" size={14} color={GREEN} />}
        <P className="flex-1 text-[14px]" fontFamily="Rubik-Medium" style={{ color: tint }}>
          Round {round}
        </P>
        <Icon name="chevron-right" size={16} color={tint} />
      </Pressable>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint="Folds the round"
      onPress={onToggle}
      hitSlop={6}
      className={
        first ? "flex-row items-center gap-2 pl-1" : "flex-row items-center gap-2 pl-1 mt-2"
      }
    >
      <P
        className="text-[11px] uppercase tracking-[1px]"
        fontFamily="Rubik-SemiBold"
        style={{ color: tint }}
      >
        Round {round}
      </P>
      {done && !current && <Icon name="check" size={12} color={GREEN} />}
      <View className="flex-1 h-px bg-[#2c2c2b]" />
      <Icon name="chevron-down" size={14} color="#6b6b6e" />
    </Pressable>
  );
};

/** A superset round's rows fade in as it opens and out as it folds, while the card glides */
const ROUND_IN = FadeIn.duration(280).easing(Easing.out(Easing.cubic));
const ROUND_OUT = FadeOut.duration(180);

/**
 * The dashed warm-up box under an exercise's name: the suggested warm-up sets with ＋ and ⋯, then,
 * once ＋ planned them, each set still to do with its ✓ (logging it starts a short rest).
 */
const WarmupBoxView = ({
  we,
  box,
  bandNames,
  h,
}: {
  we: SessionExercise;
  box: WarmupBox;
  bandNames: Map<string, string>;
  h: CardHandlers;
}) => {
  // Done as an easier ladder step, the sets read in that step's units
  const as = box.step?.exercise ?? we.exercise;
  const text = (s: SetDraft) =>
    formatSet(s.segments, as.kind as ExerciseKind, as.loadStyle as LoadStyle, bandNames);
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
        box.sets.map((s, i) => (
          <View key={i} className="flex-row items-center gap-3 h-10">
            <Icon name="flame" size={18} color={WARMUP_COLOR} />
            <P className="flex-1 text-[17px]" fontFamily="Arimo-Bold" numberOfLines={1}>
              {shown(s)}
            </P>
            {i === 0 && (
              <RealButton
                variant="neutral"
                size="pillSm"
                icon="check"
                accessibilityLabel={`Confirm warm-up ${text(s)}`}
                onPress={() => h.onConfirmWarmup(we, s, box.sets.length === 1)}
              />
            )}
          </View>
        ))
      ) : (
        <View className="flex-row flex-wrap gap-1.5">
          {box.sets.map((s, i) => (
            <View key={i} className="px-2.5 py-1 rounded-[9px] bg-[#2c2c2e]">
              <P className="text-[14px]">{shown(s)}</P>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const MemberHeader = ({
  we,
  tag,
  editable,
  h,
  onCollapse,
  bump,
  step,
  guard,
  lock,
  target,
  activity = false,
  going = false,
}: {
  we: SessionExercise;
  tag?: string;
  editable: boolean;
  h: CardHandlers;
  /** A duration or distance exercise: no sets or targets, just its clock */
  activity?: boolean;
  /** Its clock is running, or "paused" */
  going?: boolean | "paused";
  /** The progression bump line, while it applies and wasn't undone */
  bump?: string;
  /** A progression suggestion (spec 22): the green strip above the bump line */
  step?: StepStripData;
  /** A guardrail fix's line ("60% · 2 sets, +12 kg"), while it applies and wasn't undone */
  guard?: string;
  /** "🔒 Finish the traps warm-up first", while a spot warm-up locks it (spec 2.5) */
  lock?: string;
  /** Another routine's newer target: the box, or the line after "Use" */
  target?: TargetLine;
  /** Shown on a done or skipped card that was opened, left of the actions button */
  onCollapse?: () => void;
}) => (
  <View className="gap-0.5" style={{ opacity: we.status === "skipped" ? 0.5 : 1 }}>
    <View className="flex-row items-center gap-2">
      {tag && (
        <View className="items-center justify-center px-1.5 h-6 rounded-md bg-[#3a3a39]">
          <P className="text-[12px]" fontFamily="Rubik-SemiBold">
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
    {going && <GoingLabel paused={going === "paused"} />}
    {/* Sets, target and rest only: each set row shows its own kg and bands. A goal range leads in blue */}
    {!activity && (
      <P className="text-sm text-[#a1a1a6]">
        {goalText(we.exercise.kind as ExerciseKind, we.targetMin, we.targetMax) ? (
          <>
            <P className="text-[15px]" fontFamily="Rubik-SemiBold" style={{ color: GOAL_BLUE }}>
              {goalText(we.exercise.kind as ExerciseKind, we.targetMin, we.targetMax)}
            </P>
            {` · ${formatTarget(we.exercise.kind as ExerciseKind, we.plannedSets, null, null, we.restSec, undefined, we.timed && we.exercise.perSide)}`}
          </>
        ) : (
          formatTarget(
            we.exercise.kind as ExerciseKind,
            we.plannedSets,
            we.targetMin,
            we.targetMax,
            we.restSec,
            undefined,
            we.timed && we.exercise.perSide
          )
        )}
      </P>
    )}
    {step && (
      <StepStrip
        step={step}
        onUse={editable ? () => h.onUseStep(we) : undefined}
        onNotYet={editable ? () => h.onStepNotYet(we) : undefined}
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

/** Room at the start of a tile's name for its tag badge */
const TILE_TAG_ROOM = "\u2003\u2003\u2002";
/** Width the − / + buttons take at the end of the name's last line: 2 × 30 + gap, inset, spacing */
const TILE_BUTTONS_WIDTH = 72;

/**
 * A superset's sets: a tile per exercise with its tag and name (up to two lines) and − / +
 * buttons at the end of the last line. When that line has no room left for them, they get a row
 * of their own under the name, so a long name never runs under them.
 */
const SupersetSetTile = ({
  we,
  tag,
  removable,
  onAdd,
  onRemove,
}: {
  we: SessionExercise;
  tag: string;
  removable: boolean;
  onAdd: () => void;
  onRemove: () => void;
}) => {
  const [nameWidth, setNameWidth] = useState(0);
  const [lastLine, setLastLine] = useState<{ width: number; count: number } | null>(null);
  const ownRow =
    !!lastLine &&
    nameWidth > 0 &&
    (lastLine.count > 2 || nameWidth - lastLine.width < TILE_BUTTONS_WIDTH);
  const buttons = (
    <>
      <TileButton
        icon="remove"
        rgb="255,105,97"
        label={`Remove the last unlogged set of ${we.exercise.name}`}
        disabled={!removable}
        onPress={onRemove}
      />
      <TileButton
        icon="add"
        rgb="10,132,255"
        label={`Add a set of ${we.exercise.name}`}
        onPress={onAdd}
      />
    </>
  );
  return (
    <View
      className="relative px-2.5 py-2 rounded-xl bg-[#2c2c2b] min-h-[68px]"
      style={{ flexBasis: "47%", flexGrow: 1 }}
    >
      {/* The tag badge, as on the rows; the name leaves room for it at the start of its first line */}
      <View className="absolute items-center justify-center px-1.5 h-6 rounded-md bg-[#3a3a39] left-2.5 top-[9px]">
        <P className="text-[12px]" fontFamily="Rubik-SemiBold">
          {tag}
        </P>
      </View>
      <P
        className="text-[14px] leading-[26px]"
        numberOfLines={2}
        onLayout={e => setNameWidth(e.nativeEvent.layout.width)}
        onTextLayout={e => {
          const lines = e.nativeEvent.lines;
          const last = lines[Math.min(lines.length, 2) - 1];
          if (last) setLastLine({ width: last.width, count: lines.length });
        }}
      >
        <P className="text-transparent">{TILE_TAG_ROOM}</P>
        {we.exercise.name}
      </P>
      {ownRow ? (
        <View className="flex-row gap-1.5 self-end -mr-1 mt-1">{buttons}</View>
      ) : (
        <View className="absolute flex-row gap-1.5 right-1.5 bottom-1.5">{buttons}</View>
      )}
    </View>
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
        className="items-center justify-center flex-1 h-9 rounded-[10px] bg-primary active:opacity-70"
      >
        <P className="text-sm text-white" fontFamily="Rubik-Medium">
          {line.use}
        </P>
      </Pressable>
    </View>
  </View>
);

export const ExerciseCard = ({
  members,
  state,
  collapsed,
  celebrate,
  color,
  ghostsByExercise,
  bumpByExercise,
  stepByExercise,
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
}: {
  members: SessionExercise[];
  state: CardState;
  collapsed: boolean;
  celebrate: boolean;
  color: string;
  /** The planned rows per workout_exercise id: its starting rows, or the bumped ones while the
   * bump applies, with the user's unlogged edits in place */
  ghostsByExercise: Map<string, (SetDraft | null)[]>;
  /** The bump line per workout_exercise id */
  bumpByExercise: Map<string, string>;
  /** The step strip per workout_exercise id, while a progression suggestion stands (spec 22) */
  stepByExercise?: Map<string, StepStripData>;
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
}) => {
  /** The row − Set is sliding out, as "memberId:rowIndex" */
  const [leaving, setLeaving] = useState<string | null>(null);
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
  const next = order ? nextRow(order, members) : null;
  // Only the current round shows its rows; read only, or with all done, every round does
  const currentRound = editable && next ? next.round : null;
  const [roundsState, setRoundsState] = useState<RoundsState>(() => ({
    current: currentRound,
    manual: new Map(),
  }));
  const rounds = syncRounds(roundsState, currentRound);
  if (rounds !== roundsState) setRoundsState(rounds);
  const roundGroups = order
    ? order.reduce<{ round: number; rows: typeof order }[]>((groups, r) => {
        const last = groups.at(-1);
        if (last?.round === r.round) last.rows.push(r);
        else groups.push({ round: r.round, rows: [r] });
        return groups;
      }, [])
    : [];
  /** A logged work set's planned row, as ✓ would have saved it (see SetRow's ✓) */
  const targetFor = (we: SessionExercise, row: CardRow) => {
    const set = row.confirmed ? we.sets[row.index] : undefined;
    if (!set || set.warmup) return null;
    // Logged work sets hold the first planned rows, in order
    const work = we.sets.slice(0, row.index).filter(s => !s.warmup).length;
    const ghosts = ghostsOf(we);
    if (work >= ghosts.length) return null;
    const kind = we.exercise.kind as ExerciseKind;
    return confirmDraft(ghosts[work], kind, we.exercise.perSide, we.targetMin, we.targetMax);
  };
  const isFresh = (we: SessionExercise, row: CardRow) =>
    we.id === freshId && row.index === rowsCache.get(we.id)!.length - 1;
  const keyOf = (memberId: string, row: number) => `${memberId}:${row}`;
  const isLeaving = (we: SessionExercise, row: CardRow) => leaving === keyOf(we.id, row.index);
  const totalRows = [...rowsCache.values()].reduce((n, rows) => n + rows.length, 0);
  // The set is gone: let the card go, and its background glides to the new height
  useEffect(() => {
    setLeaving(null);
    setHold(null);
  }, [totalRows]);
  /**
   * − Set takes off the last row in three steps: it slides out, its space closes so what is below
   * rises into it, then the set is deleted and the card's background shrinks.
   */
  const removeSet = (we: SessionExercise, sets: number) => {
    setHold(cardHeight.current);
    setLeaving(keyOf(we.id, rowsCache.get(we.id)!.length - 1));
    setTimeout(() => handlers.onRemoveSet(we, sets), ROW_OUT_MS + ROW_SHUT_MS);
    // If the delete never happened (another action was still running), put everything back
    setTimeout(() => {
      setLeaving(null);
      setHold(null);
    }, 2000);
  };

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
              {members.map((we, i) => {
                const box =
                  editable && we.status !== "skipped" ? warmupByExercise.get(we.id) : null;
                return (
                  <React.Fragment key={we.id}>
                    <MemberHeader
                      we={we}
                      tag={tagOf(we)}
                      editable={editable}
                      h={handlers}
                      bump={bumpByExercise.get(we.id)}
                      step={stepByExercise?.get(we.id)}
                      guard={guardLineByExercise.get(we.id)}
                      lock={lockLineByExercise?.get(we.id)}
                      target={editable ? targetLineByExercise.get(we.id) : undefined}
                      onCollapse={state !== "open" && i === 0 ? onToggle : undefined}
                      activity={!!activity}
                      going={!clock ? false : clock.pausedAt != null ? "paused" : true}
                    />
                    {box && <WarmupBoxView we={we} box={box} bandNames={bandNames} h={handlers} />}
                  </React.Fragment>
                );
              })}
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
              {/* Rows already there when the card opens or closes don't animate; added and removed ones do */}
              {!activity && (
                <LayoutAnimationConfig skipEntering skipExiting>
                  <View className="gap-1.5">
                    {order
                      ? roundGroups.map(({ round, rows }, i) => {
                          const open = isRoundOpen(rounds, round);
                          return (
                            // Each round glides into place while one above opens or folds
                            <Animated.View
                              key={`round-${round}`}
                              layout={CARD_GLIDE}
                              className="gap-1.5"
                            >
                              {/* A round whose only row is leaving takes its heading along */}
                              <RowMotion
                                fresh={false}
                                leaving={rows.every(o => leaving === keyOf(o.memberId, o.row))}
                              >
                                <RoundHeader
                                  round={round + 1}
                                  first={i === 0}
                                  done={rows.every(o => {
                                    const m = members.find(x => x.id === o.memberId)!;
                                    return m.status === "skipped" || o.row < m.sets.length;
                                  })}
                                  current={round === currentRound}
                                  open={open}
                                  onToggle={() => setRoundsState(toggleRound(rounds, round))}
                                />
                              </RowMotion>
                              {open && (
                                <Animated.View
                                  entering={ROUND_IN}
                                  exiting={ROUND_OUT}
                                  className="gap-1.5"
                                >
                                  {rows.map(r => {
                                    const we = members.find(m => m.id === r.memberId)!;
                                    const row = rowsCache.get(we.id)![r.row];
                                    return (
                                      <RowMotion
                                        key={`${r.memberId}-${r.row}`}
                                        fresh={isFresh(we, row)}
                                        leaving={isLeaving(we, row)}
                                      >
                                        <SetRow
                                          we={we}
                                          row={row}
                                          ghost={ghostFor(we, row)}
                                          target={targetFor(we, row)}
                                          lastWork={lastByExercise.get(we.id) ?? []}
                                          lastRests={lastRestsByExercise.get(we.id) ?? []}
                                          tag={r.tag}
                                          name={we.exercise.name}
                                          outlined={editable && next === r}
                                          color={color}
                                          bandNames={bandNames}
                                          bandsById={bandsById}
                                          exerciseNames={exerciseNames}
                                          editable={editable && we.status !== "skipped"}
                                          bumped={bumpedFor(we, row)}
                                          h={handlers}
                                        />
                                      </RowMotion>
                                    );
                                  })}
                                </Animated.View>
                              )}
                            </Animated.View>
                          );
                        })
                      : rowsCache.get(members[0].id)!.map(row => (
                          <RowMotion
                            key={row.index}
                            fresh={isFresh(members[0], row)}
                            leaving={isLeaving(members[0], row)}
                          >
                            <SetRow
                              we={members[0]}
                              row={row}
                              ghost={ghostFor(members[0], row)}
                              target={targetFor(members[0], row)}
                              lastWork={lastByExercise.get(members[0].id) ?? []}
                              lastRests={lastRestsByExercise.get(members[0].id) ?? []}
                              outlined={false}
                              color={color}
                              bandNames={bandNames}
                              bandsById={bandsById}
                              exerciseNames={exerciseNames}
                              editable={editable && members[0].status !== "skipped"}
                              bumped={bumpedFor(members[0], row)}
                              h={handlers}
                            />
                          </RowMotion>
                        ))}
                  </View>
                </LayoutAnimationConfig>
              )}
              {editable && group && (
                <View className="flex-row flex-wrap gap-1.5">
                  {members
                    .filter(m => m.status !== "skipped")
                    .map(m => {
                      const ghostCount = ghostsOf(m).length;
                      return (
                        <SupersetSetTile
                          key={m.id}
                          we={m}
                          tag={tagOf(m)!}
                          removable={
                            ghostCount > 1 && (rowsCache.get(m.id) ?? []).some(r => !r.confirmed)
                          }
                          onAdd={() => handlers.onAddSet(m)}
                          onRemove={() => removeSet(m, ghostCount - 1)}
                        />
                      );
                    })}
                </View>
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
