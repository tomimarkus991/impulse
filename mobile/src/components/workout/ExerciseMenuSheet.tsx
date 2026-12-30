import { Icon, isControlIcon, type IconName } from "../ui/Icon";
import React, { useMemo, useState } from "react";
import { Pressable, Switch, View } from "react-native";
import * as Haptics from "expo-haptics";
import type { ExerciseKind, SelectExercise } from "../../db/types";
import type { SessionExercise } from "../../db/workoutSession";
import { laddersFor } from "../../workout/progressions";
import { SECTION_LABEL, SECTIONS } from "../../workout/labels";
import { ProgressionLadder } from "../exercises/ProgressionLadder";
import { P } from "../P";
import { formatClock } from "../../workout/formatClock";
import {
  DEFAULT_PAIN_SCORE,
  REASON_ICON,
  withScore,
  type PainEntry,
  type PainReason,
  type SkipPain,
} from "../../workout/pain";
import { togglePainSpot } from "../../workout/setTags";
import { PainPicker } from "./PainPicker";

import { loadsFor } from "../../workout/setLoads";
import { Field } from "../ui/Field";
import { RealButton } from "../ui/RealButton";
import { RestPicker } from "../ui/RestPicker";
import { Sheet, SheetScrollView } from "../ui/Sheet";
import { ExerciseDetails } from "../exercises/ExerciseInfo";
import { CardSection, MaxChip, StepRow } from "../templates/TemplateItemCard";
import { RepGoalTiles } from "../templates/RepGoalTiles";
import { goalOf, GOALS } from "../../workout/repGoal";
import { MAX_TARGET } from "../../workout/formatTarget";
import { goalText } from "../../workout/goalBar";
import { targetLabel } from "../../workout/targetHint";
import { stepTargets, type Targets } from "../../workout/targetStep";
import { HINTS } from "../../workout/hints";
import type { HintRef } from "../hints/hintController";
import { useHint } from "../hints/useHint";
import { SLIDE_IN_MS, useAfter } from "../hints/useAfter";
import { HintMark } from "../hints/CoachMark";

type Mode =
  | "menu"
  | "why"
  | "where"
  | "skip"
  | "note"
  | "remove"
  | "step"
  /** A step tapped in Change step: its info, with Switch pinned below */
  | "stepInfo"
  /** Switch tapped: "Replace Wall HSPU?" */
  | "stepConfirm"
  /** Sets, goal, kg and rest on one page, with the way into a kg goal */
  | "plan"
  | "move";

/** What the plan page changed; a field left out stayed as it was */
export type PlanChanges = {
  sets?: number | null;
  kg?: number | null;
  goal?: { min: number | null; max: number | null };
  restSec?: number | null;
};

/** "Why skip it today?": a spot (hurts, protecting, feels off) or just skip */
export const REASONS: {
  reason: PainReason | null;
  icon: IconName;
  title: string;
  subtitle: string;
}[] = [
  {
    reason: "pain",
    icon: REASON_ICON.pain,
    title: "It hurts",
    subtitle: "Pick the spot and how much",
  },
  {
    reason: "protect",
    icon: REASON_ICON.protect,
    title: "Protecting a spot",
    subtitle: "Doesn't hurt, saving it",
  },
  { reason: "off", icon: REASON_ICON.off, title: "Feels off", subtitle: "Not pain, just weird" },
  { reason: null, icon: "skip", title: "Just skip", subtitle: "Tired, no time, no gear…" },
];

export const WHERE: Record<PainReason, { title: string; hint?: string }> = {
  pain: { title: "Where does it hurt?" },
  protect: { title: "What are you protecting?", hint: "Tap what you're protecting" },
  off: { title: "What feels off?", hint: "Tap what feels off" },
};

/** One big choice on the why page: icon, title and a grey line */
export const ReasonRow = ({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={title}
    accessibilityHint={subtitle}
    onPress={onPress}
    className="flex-row items-center gap-3.5 px-4 py-3.5 rounded-[16px] bg-[#2a2a29] active:bg-[#3a3a39]"
  >
    <View className="items-center w-9">
      <Icon name={icon} size={28} />
    </View>
    <View className="flex-1">
      <P className="text-[17px]" fontFamily="Rubik-SemiBold" numberOfLines={1}>
        {title}
      </P>
      <P className="text-[13px] text-[#8e8e93]" numberOfLines={1}>
        {subtitle}
      </P>
    </View>
    <Icon name="chevron-right" size={18} color="#8e8e93" />
  </Pressable>
);

/** Back to the why page, left of a follow-up page's title */
export const BackButton = ({
  onPress,
  label = "Back to why",
}: {
  onPress: () => void;
  label?: string;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    hitSlop={10}
    className="items-center justify-center w-8 h-8 -ml-1 active:opacity-60"
  >
    <Icon name="chevron-left" size={22} color="#E5E5E7" />
  </Pressable>
);

/** A tile for an everyday edit, showing its value now, e.g. "20 kg" over "kg" */
const Tile = ({
  icon,
  value,
  label,
  onPress,
  wide = false,
}: {
  icon: IconName;
  value: string;
  label: string;
  onPress: () => void;
  /** The whole row, for the plan */
  wide?: boolean;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`${label}: ${value}`}
    onPress={onPress}
    className="px-3.5 py-2.5 rounded-[16px] bg-[#3a3a39] active:bg-[#4a4a49]"
    style={{ flexBasis: wide ? "100%" : "47%", flexGrow: 1 }}
  >
    <Icon name={icon} size={19} />
    <P className="text-base mt-1.5" fontFamily="Rubik-SemiBold" numberOfLines={1}>
      {value}
    </P>
    <P className="text-[13px] text-[#8e8e93]" numberOfLines={1}>
      {label}
    </P>
  </Pressable>
);

/** One line in a grouped list; red when it takes something away */
export const Row = ({
  icon,
  label,
  description,
  destructive,
  right,
  onPress,
  targetRef,
}: {
  icon: IconName;
  label: string;
  /** Drawn at the row's right end, e.g. a level tag */
  right?: React.ReactNode;
  /** A grey line under the label */
  description?: string;
  destructive?: boolean;
  onPress: () => void;
  /** A coach mark's target (roadmap 9 ②) */
  targetRef?: HintRef;
}) => {
  const color = destructive ? "#ff6961" : "#E5E5E7";
  return (
    <Pressable
      ref={targetRef}
      accessibilityRole="button"
      accessibilityHint={description}
      onPress={onPress}
      className="flex-row items-center gap-3 px-4 py-2 min-h-[52px] active:bg-[#4a4a49]"
    >
      <Icon name={icon} size={19} color={isControlIcon(icon) ? color : undefined} />
      <View className="flex-1">
        <P
          className="text-base"
          fontFamily="Rubik-Medium"
          style={{ color }}
          numberOfLines={right ? 2 : 1}
        >
          {label}
        </P>
        {description && (
          <P className="text-[13px] text-[#8e8e93]" numberOfLines={1}>
            {description}
          </P>
        )}
      </View>
      {right}
    </Pressable>
  );
};

/** Rows on one rounded panel with hairlines between them; renders nothing when all are hidden */
export const Group = ({ children }: { children: React.ReactNode }) => {
  const rows = React.Children.toArray(children).filter(Boolean);
  if (!rows.length) return null;
  return (
    <View className="overflow-hidden rounded-[16px] bg-[#3a3a39]">
      {rows.map((row, i) => (
        <View key={i} style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#2c2c2b" } : null}>
          {row}
        </View>
      ))}
    </View>
  );
};

const MoveButton = ({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: "arrow-up" | "arrow-down";
  label: string;
  disabled: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    hitSlop={4}
    className="items-center justify-center rounded-xl size-10 bg-[#4a4a49] active:opacity-60"
    style={{ opacity: disabled ? 0.3 : 1 }}
  >
    <Icon name={icon} size={20} color="#fff" />
  </Pressable>
);

/**
 * A card's ••• actions in one sheet: tiles for kg, rest, note and Move (each showing its value),
 * then superset changes, Change step and Swap exercise, then Skip and Remove.
 * The follow-up steps stay in the same sheet, so no second modal or alert opens over a closing one.
 */
export const ExerciseMenuSheet = ({
  we,
  exercises,
  onChangeStep,
  onSwap,
  onAddWarmup,
  onSkip,
  nextKg,
  kgStep,
  rest,
  sets,
  goalInRoutine,
  onPlan,
  kgGoal,
  onKgGoal,
  order,
  onMove,
  onMoveSection,
  superset,
  joinName,
  onSuperset,
  onNote,
  onRemove,
  warmups,
  onWarmups,
  todaySpots = [],
  onClose,
}: {
  we: SessionExercise;
  /** Every exercise, to find the steps of its progression */
  exercises: SelectExercise[];
  onChangeStep: (exercise: SelectExercise) => void;
  /** "Swap exercise": picks any exercise for some of the sets left; hidden when not given */
  onSwap?: () => void;
  /** "Add warm-up": opens the sheet to pick warm-up sets by hand; hidden when not given */
  onAddWarmup?: () => void;
  /** "Skip today" with a note and, unless it was just skipped, the spots it was skipped for */
  onSkip: (note: string, skip: SkipPain | null) => void;
  /** The next set's kg as it will be logged (menuLoad/nextRowKg): the routine's or last time's */
  nextKg: number | null;
  /**
   * The rest it uses now (a superset's sits on its last member), and whether the routine has
   * the exercise, to offer saving it there too. Null for warm-ups, which don't rest.
   */
  rest: { restSec: number | null; superset: boolean; inRoutine: boolean } | null;
  /** How far one kg step moves, e.g. 2.5 */
  kgStep: number;
  /** The sets this workout plans for it, logged ones included; null hides the row (a superset) */
  sets: number | null;
  /** Whether the routine has the exercise, to offer saving the plan there too */
  goalInRoutine: boolean;
  /**
   * Saves the plan page: kg and sets for this workout, goal and rest for this workout and, with
   * `alsoRoutine`, the routine
   */
  onPlan: (plan: PlanChanges, alsoRoutine: boolean) => void;
  /** The kg goal (tendon plan) line: "15 → 20 kg · +1 kg every 4 weeks", or null with none yet */
  kgGoal?: { text: string | null };
  /** Opens the kg goal's setup; the page's changes are saved for this workout first */
  onKgGoal?: (plan: PlanChanges) => void;
  /** This workout's cards in the exercise's section, in order, for Move */
  order: { ids: string[]; name: string }[];
  /** Moves its card one place; the sheet stays open for the next tap */
  onMove: (direction: -1 | 1) => void;
  /** Moves its card to the end of another section, for this workout */
  onMoveSection: (section: (typeof SECTIONS)[number]) => void;
  /** Its superset's letter and size; null when it is on its own */
  superset: { letter: string; size: number } | null;
  /** On its own: the exercise (or superset) on the card above, to join; null at the top */
  joinName: string | null;
  /** Changes this workout's supersets: take it out, split its superset, or join the card above */
  onSuperset: (action: "takeOut" | "split" | "join") => void;
  onNote: (note: string) => void;
  onRemove: () => void;
  /** Whether warm-up suggestions are on for the exercise; the switch is hidden when null */
  warmups: boolean | null;
  onWarmups: (on: boolean) => void;
  /** The spots this workout already named (todaySpots): a skip's spot page starts with them */
  todaySpots?: PainEntry[];
  onClose: () => void;
}) => {
  const [mode, setMode] = useState<Mode>("menu");
  const [text, setText] = useState("");
  const [restSec, setRestSec] = useState<number | null>(null);
  // The plan page's goal range (its sets is unused), sets and kg
  const [range, setRange] = useState<Targets>({ sets: 1, min: null, max: null });
  const [planSets, setPlanSets] = useState<number | null>(sets);
  const [planKg, setPlanKg] = useState<number | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [reason, setReason] = useState<PainReason>("pain");
  const [spots, setSpots] = useState<PainEntry[]>([]);
  // The step tapped in Change step, shown before switching to it
  const [preview, setPreview] = useState<SelectExercise | null>(null);
  const name = we.exercise.name;
  const kind = we.exercise.kind as ExerciseKind;
  // Only reps and holds have a goal range to change here
  const hasGoalRange = kind === "reps" || kind === "time";
  const goalUnit = kind === "time" ? "s" : "reps";
  const goalValue =
    goalText(kind, we.targetMin, we.targetMax)?.replace(/^Goal /, "") ??
    (we.targetMin == null && we.targetMax == null
      ? "none"
      : targetLabel(kind, we.targetMin, we.targetMax));
  const stepRange = (field: "min" | "max", dir: 1 | -1) => {
    const next = stepTargets(range, field, dir, kind === "time" ? 5 : 1);
    if (next.min === range.min && next.max === range.max) return;
    Haptics.selectionAsync().catch(() => {});
    setRange(next);
  };
  const addedKg = we.exercise.loadStyle === "bodyweight";
  const current = exercises.find(e => e.id === we.exerciseId);
  // The kg the next set would take: what Change kg starts from
  const currentKg =
    nextKg ?? loadsFor(we.targetLoadKg, we.targetSetLoadsKg, we.sets.length + 1).at(-1) ?? null;
  // Work sets logged (confirmed or skipped): they stay put when the step changes
  const doneSets = we.sets.filter(s => !s.warmup).length;
  const goalKind = hasGoalRange ? (kind as "reps" | "time") : null;
  const goal = goalKind ? goalOf(range.min, range.max, goalKind) : "custom";
  const openPlan = () => {
    setRange({ sets: 1, min: we.targetMin, max: we.targetMax });
    setPlanSets(sets);
    setPlanKg(currentKg);
    setRestSec(rest?.restSec ?? null);
    setCustomOpen(!!goalKind && goalOf(we.targetMin, we.targetMax, goalKind) === "custom");
    setMode("plan");
  };
  const planChanges = (): PlanChanges => ({
    sets: planSets !== sets ? planSets : undefined,
    kg: planKg !== currentKg ? planKg : undefined,
    goal:
      hasGoalRange && (range.min !== we.targetMin || range.max !== we.targetMax)
        ? { min: range.min, max: range.max }
        : undefined,
    restSec: rest && restSec !== rest.restSec ? restSec : undefined,
  });
  const stepKg = (dir: 1 | -1) => {
    const base = planKg ?? 0;
    const next = Math.max(0, Math.round((base + dir * kgStep) * 100) / 100);
    if (next === base && planKg != null) return;
    Haptics.selectionAsync().catch(() => {});
    setPlanKg(next || null);
  };
  const kgText = (kg: number | null) => (kg == null ? "none" : `${addedKg ? "+" : ""}${kg}`);
  const planValue = [
    sets && hasGoalRange && goalValue !== "none" ? `${sets} × ${goalValue}` : null,
    !hasGoalRange && sets ? `${sets} sets` : null,
    hasGoalRange && !sets ? goalValue : null,
    currentKg != null ? `${kgText(currentKg)} kg` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const planLabel = [
    "plan",
    kgGoal?.text,
    rest?.restSec ? `rest ${formatClock(rest.restSec * 1000)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const ladders = useMemo(
    () => (current ? laddersFor(current, exercises) : []),
    [current, exercises]
  );
  // The changeStep coach mark (roadmap 9 ②), on the menu once the sheet has slid in
  const slidIn = useAfter(SLIDE_IN_MS);
  const changeStepHint = useHint("changeStep", slidIn && mode === "menu" && ladders.length > 0);
  const { targetRef: changeStepRef } = changeStepHint;

  if (mode === "stepInfo" && preview)
    return (
      <Sheet visible onClose={onClose} tall fill onBack={() => setMode("step")}>
        <View className="flex-row items-center gap-1 pb-3">
          <BackButton label="Back to steps" onPress={() => setMode("step")} />
          <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold" numberOfLines={1}>
            Change step
          </P>
        </View>
        {/* Keyed, so another step starts at the top */}
        <SheetScrollView
          key={preview.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: 14, paddingBottom: 24 }}
        >
          <ExerciseDetails
            exercise={preview}
            all={exercises}
            onOpen={setPreview}
            onClose={() => setMode("step")}
          />
        </SheetScrollView>
        {/* Pinned under the info, so switching needs no scroll to the bottom */}
        <View className="pt-3">
          {preview.id === we.exerciseId ? (
            <RealButton variant="neutral" title="Back to steps" onPress={() => setMode("step")} />
          ) : (
            <RealButton title="Switch to this step" onPress={() => setMode("stepConfirm")} />
          )}
        </View>
      </Sheet>
    );

  return (
    <Sheet
      visible
      onClose={onClose}
      dragToClose={mode !== "plan"}
      onScrollStart={changeStepHint.dismiss}
      front={
        <HintMark
          id="changeStep"
          hint={changeStepHint}
          title={HINTS.changeStep.title}
          body={HINTS.changeStep.body}
        />
      }
    >
      <View className="flex-row items-center gap-1">
        {(mode === "where" || mode === "skip") && <BackButton onPress={() => setMode("why")} />}
        {mode === "stepConfirm" && (
          <BackButton label="Back to the step's info" onPress={() => setMode("stepInfo")} />
        )}
        <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold" numberOfLines={2}>
          {mode === "why"
            ? "Why skip it today?"
            : mode === "where"
              ? WHERE[reason].title
              : mode === "skip"
                ? `Skip ${name}`
                : mode === "remove"
                  ? `Remove ${name}?`
                  : mode === "step"
                    ? "Change step"
                    : mode === "stepConfirm"
                      ? `Replace ${name}?`
                      : mode === "plan"
                        ? `Plan · ${name}`
                        : mode === "move"
                          ? "Move in this workout"
                          : name}
        </P>
      </View>
      {mode === "menu" && superset && (
        <P className="-mt-2 text-[13px] text-[#8e8e93]">
          Superset {superset.letter} · {superset.size} exercises
        </P>
      )}
      {mode === "menu" && (
        <View className="gap-2">
          <View className="flex-row flex-wrap gap-2">
            {/* Sets, goal, kg and rest in one place: what to do today */}
            {we.status !== "skipped" && (
              <Tile
                icon="flag"
                value={planValue || "Set a goal"}
                label={planLabel}
                onPress={openPlan}
                wide
              />
            )}
            <Tile
              icon="note"
              value="Note"
              label={we.note || "none yet"}
              onPress={() => {
                setText(we.note ?? "");
                setMode("note");
              }}
            />
            {order.length > 1 && (
              <Tile
                icon="reorder"
                value="Move"
                label="earlier / later"
                onPress={() => setMode("move")}
              />
            )}
          </View>
          <Group>
            {superset && (
              <Row
                icon="leave"
                label={`Take out of superset ${superset.letter}`}
                onPress={() => onSuperset("takeOut")}
              />
            )}
            {superset && superset.size > 2 && (
              <Row
                icon="split"
                label={`Split superset ${superset.letter}`}
                onPress={() => onSuperset("split")}
              />
            )}
            {joinName && (
              <Row
                icon="superset"
                label={`Superset with ${joinName}`}
                onPress={() => onSuperset("join")}
              />
            )}
            {onAddWarmup && (
              <Row
                icon="flame"
                label="Add warm-up"
                description="Easier sets before your first set"
                onPress={onAddWarmup}
              />
            )}
            {ladders.length > 0 && (
              <Row
                icon="step"
                label="Change step"
                // Set apart from Swap: same move, other difficulty vs. a different exercise
                description="Easier or harder version of this move"
                targetRef={changeStepRef}
                onPress={() => {
                  changeStepHint.close();
                  setMode("step");
                }}
              />
            )}
            {onSwap && (
              <Row
                icon="swap"
                label="Swap exercise"
                description="A different exercise, for some sets"
                onPress={onSwap}
              />
            )}
          </Group>
          {warmups != null && (
            <Group>
              <View className="flex-row items-center gap-3 px-4 py-2 min-h-[52px]">
                <Icon name="flame" size={19} />
                <View className="flex-1">
                  <P className="text-base" fontFamily="Rubik-Medium" numberOfLines={1}>
                    Warm-up suggestions
                  </P>
                  <P className="text-[13px] text-[#8e8e93]" numberOfLines={1}>
                    {warmups ? "On for every workout" : "Off · turn on to see them again"}
                  </P>
                </View>
                <Switch
                  accessibilityLabel={`Warm-up suggestions for ${name}`}
                  value={warmups}
                  onValueChange={onWarmups}
                  trackColor={{ true: "#30D158", false: "#48484a" }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </Group>
          )}
          <Group>
            {we.status !== "skipped" && (
              <Row icon="skip" label="Skip today" onPress={() => setMode("why")} />
            )}
            <Row
              icon="trash"
              label="Remove from workout"
              destructive
              onPress={() => (we.sets.length ? setMode("remove") : onRemove())}
            />
          </Group>
        </View>
      )}
      {mode === "why" && (
        <View className="gap-2">
          {REASONS.map(r => (
            <ReasonRow
              key={r.title}
              icon={r.icon}
              title={r.title}
              subtitle={r.subtitle}
              onPress={() => {
                setText("");
                if (!r.reason) return setMode("skip");
                // Another reason starts over from today's spots, so a second skip needs no picking
                if (r.reason !== reason || !spots.length)
                  // A protected spot has no score: as pain it starts at the usual one
                  setSpots(
                    todaySpots.map(e =>
                      r.reason === "pain" && e.score <= 0 ? { ...e, score: DEFAULT_PAIN_SCORE } : e
                    )
                  );
                setReason(r.reason);
                setMode("where");
              }}
            />
          ))}
        </View>
      )}
      {mode === "where" && (
        <>
          <PainPicker
            spots={spots}
            scores={reason === "pain"}
            hint={WHERE[reason].hint}
            onPick={spot => setSpots(p => togglePainSpot({ tags: ["pain"], pain: p }, spot).pain)}
            onScore={(spot, n) => setSpots(p => withScore(p, spot, n))}
          />
          <Field label="Note (optional)" value={text} onChangeText={setText} multiline />
          <RealButton
            title="Skip"
            disabled={!spots.length}
            onPress={() => onSkip(text, { reason, spots })}
          />
        </>
      )}
      {(mode === "skip" || mode === "note") && (
        <>
          <Field
            label={mode === "skip" ? "Reason (optional)" : "Note"}
            value={text}
            onChangeText={setText}
            autoFocus
            multiline
          />
          <RealButton
            title={mode === "skip" ? "Skip" : "Save"}
            onPress={() => (mode === "skip" ? onSkip(text, null) : onNote(text))}
          />
        </>
      )}
      {mode === "plan" && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            {we.sets.length
              ? "For this workout. Logged sets keep their numbers."
              : "For this workout."}
          </P>
          {planSets != null && (
            <StepRow
              label="Sets"
              text={String(planSets)}
              empty={false}
              onStep={dir => {
                const next = Math.min(20, Math.max(Math.max(1, doneSets), planSets + dir));
                if (next === planSets) return;
                Haptics.selectionAsync().catch(() => {});
                setPlanSets(next);
              }}
              canLess={planSets > Math.max(1, doneSets)}
              canMore={planSets < 20}
              right={null}
            />
          )}
          {goalKind && (
            <CardSection title="What are you training?">
              <RepGoalTiles
                kind={goalKind}
                selected={goal === "custom" ? null : goal}
                onPick={g => setRange(r => ({ ...r, min: GOALS[g].min, max: GOALS[g].max }))}
                customOpen={customOpen}
                onToggleCustom={() => setCustomOpen(o => !o)}
              />
              {customOpen && (
                <View className="gap-3">
                  <StepRow
                    label={`Min ${goalUnit}`}
                    text={range.min == null ? "–" : String(range.min)}
                    empty={range.min == null}
                    onStep={dir => stepRange("min", dir)}
                    canLess={range.min != null}
                    canMore={range.min == null || range.min < MAX_TARGET - 1}
                    right={null}
                  />
                  <StepRow
                    label={`Max ${goalUnit}`}
                    text={
                      range.max === MAX_TARGET ? "MAX" : range.max == null ? "–" : String(range.max)
                    }
                    empty={range.max == null}
                    onStep={dir => stepRange("max", dir)}
                    canLess={range.max !== MAX_TARGET && range.max != null}
                    canMore={
                      range.max !== MAX_TARGET && (range.max == null || range.max < MAX_TARGET - 1)
                    }
                    right={
                      <MaxChip
                        on={range.max === MAX_TARGET}
                        onPress={() =>
                          setRange(r => ({ ...r, max: r.max === MAX_TARGET ? null : MAX_TARGET }))
                        }
                      />
                    }
                  />
                </View>
              )}
            </CardSection>
          )}
          <CardSection title="Kg">
            <StepRow
              label={addedKg ? "Added kg" : "Kg"}
              text={kgText(planKg)}
              empty={planKg == null}
              onStep={stepKg}
              canLess={planKg != null}
              canMore
              width={72}
              right={null}
            />
            {kgGoal && onKgGoal && (
              <Group>
                <Row
                  icon="step"
                  label={kgGoal.text ? "Kg plan" : "Plan a steady kg increase"}
                  description={kgGoal.text ?? "Slow steps: tendons adapt slower than muscle"}
                  right={<Icon name="chevron-right" size={18} color="#8e8e93" />}
                  onPress={() => onKgGoal(planChanges())}
                />
              </Group>
            )}
          </CardSection>
          {rest && (
            <CardSection title="Rest">
              <P className="text-[13px] text-[#8e8e93]">
                {rest.superset
                  ? "After the group's last exercise, from your next ✓. 0:00 for no timer."
                  : "After each set, from your next ✓. 0:00 for no timer."}
              </P>
              <RestPicker value={restSec} onChange={setRestSec} size={40} />
            </CardSection>
          )}
          <RealButton title="Save for this workout" onPress={() => onPlan(planChanges(), false)} />
          {goalInRoutine && (
            <RealButton
              variant="outline"
              title="Save to the routine too"
              onPress={() => onPlan(planChanges(), true)}
            />
          )}
        </>
      )}
      {mode === "move" && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            For this workout. At the end you can keep the new order in the routine.
          </P>
          <View className="gap-1.5">
            {order.map((card, i) => {
              const mine = card.ids.includes(we.id);
              return (
                <View
                  key={card.ids[0]}
                  className="flex-row items-center gap-3 pl-4 pr-2 rounded-[14px] min-h-[52px]"
                  style={{
                    backgroundColor: mine ? "#3a3a39" : "#2c2c2b",
                    borderWidth: 2,
                    borderColor: mine ? "#E5E5E7" : "transparent",
                  }}
                >
                  <P className="text-[13px] text-[#8e8e93] w-4">{i + 1}</P>
                  <P
                    className={
                      mine ? "flex-1 text-base text-white" : "flex-1 text-base text-[#a1a1a6]"
                    }
                    fontFamily={mine ? "Rubik-SemiBold" : "Rubik-Regular"}
                    numberOfLines={2}
                  >
                    {card.name}
                  </P>
                  {mine && (
                    <View className="flex-row gap-1.5">
                      <MoveButton
                        icon="arrow-up"
                        label="Move up"
                        disabled={i === 0}
                        onPress={() => onMove(-1)}
                      />
                      <MoveButton
                        icon="arrow-down"
                        label="Move down"
                        disabled={i === order.length - 1}
                        onPress={() => onMove(1)}
                      />
                    </View>
                  )}
                </View>
              );
            })}
          </View>
          <P className="pt-2 text-[15px] text-[#a1a1a6]">Or move it to another section:</P>
          <View className="flex-row gap-2">
            {SECTIONS.filter(section => section !== we.section).map(section => (
              <RealButton
                key={section}
                className="flex-1"
                variant="neutral"
                size="pillSm"
                title={SECTION_LABEL[section]}
                accessibilityLabel={`Move to ${SECTION_LABEL[section]}`}
                onPress={() => onMoveSection(section)}
              />
            ))}
          </View>
          <RealButton title="Done" onPress={onClose} />
        </>
      )}
      {mode === "step" && ladders.length > 0 && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            {doneSets
              ? `Easier or harder, for this workout. Its ${doneSets} done ${doneSets === 1 ? "set stays" : "sets stay"} here; the rest continue on the step you pick.`
              : "Easier or harder, for this workout."}
          </P>
          {ladders.map(ladder => (
            <View key={ladder.goal.id} className="gap-1.5">
              {ladders.length > 1 && (
                <P className="text-[13px] text-[#8e8e93]" fontFamily="Rubik-Medium">
                  Toward {ladder.goal.name}
                </P>
              )}
              <ProgressionLadder
                steps={ladder.steps}
                index={ladder.index}
                onPick={e => {
                  if (e.id === we.exerciseId) return onClose();
                  setPreview(e);
                  setMode("stepInfo");
                }}
              />
            </View>
          ))}
        </>
      )}
      {mode === "stepConfirm" && preview && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            {`${preview.name} takes ${name}'s place in this workout. `}
            {doneSets
              ? `Its ${doneSets} done ${doneSets === 1 ? "set stays" : "sets stay"}; the rest continue on ${preview.name}. `
              : ""}
            Your template stays as it is.
          </P>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <RealButton variant="neutral" title="Cancel" onPress={() => setMode("stepInfo")} />
            </View>
            <View className="flex-1">
              <RealButton title="Replace" onPress={() => onChangeStep(preview)} />
            </View>
          </View>
        </>
      )}
      {mode === "remove" && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            Its {we.sets.length} confirmed {we.sets.length === 1 ? "set is" : "sets are"} deleted.
            The template stays as it is.
          </P>
          <RealButton variant="danger" title="Remove" onPress={onRemove} />
        </>
      )}
    </Sheet>
  );
};
