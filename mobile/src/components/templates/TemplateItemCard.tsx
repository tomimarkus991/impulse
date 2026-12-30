import { Icon } from "../ui/Icon";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import type {
  ExerciseKind,
  LoadStyle,
  SelectEquipment,
  SelectExercise,
  SelectTemplateItem,
  Section,
} from "../../db/types";
import Animated from "react-native-reanimated";
import { exerciseInfo } from "../../db/exerciseInfo";
import { plansLoad } from "../../workout/addSetup";
import { eachSideSeconds, formatTarget, MAX_TARGET } from "../../workout/formatTarget";
import { SECTION_LABEL } from "../../workout/labels";
import { KG_STEP, usesBar } from "../../workout/plates";
import { SETS_MAX, stepTargets, type TargetField, type Targets } from "../../workout/targetStep";
import { goalOf, GOALS, type Goal } from "../../workout/repGoal";
import { stepTimedSeconds, toTimedTarget } from "../../workout/timedRows";
import { loadsFor, parseSetLoads, setLoadsChanges } from "../../workout/setLoads";
import { bandsFor, parseSetBands, setBandsText } from "../../workout/setBands";
import type { Load } from "../../workout/setBlocks";
import { BandChips } from "../workout/LoadPanel";
import { KgPicker, KgStepChips } from "./KgPicker";
import { PickedBands } from "./PickedBands";
import { PresetPlanSection } from "./PresetPlanSection";
import { RepGoalTiles } from "./RepGoalTiles";
import { SectionHelpLine } from "./SectionHelpLine";
import { P } from "../P";
import { RealButton, cardLift } from "../ui/RealButton";
import { optionsOf } from "../ui/Chips";
import { SelectRing } from "../ui/SelectRing";
import { SlidingTabs } from "../ui/SlidingTabs";
import { Field, toNumber } from "../ui/Field";
import { RestPicker } from "../ui/RestPicker";
import { useStepNudge } from "../ui/RollingNumber";
import { StepButton } from "../ui/StepButton";
import { LivingFace } from "../ui/LivingFace";

type Changes = Partial<
  Pick<
    SelectTemplateItem,
    | "section"
    | "sets"
    | "targetMin"
    | "targetMax"
    | "restSec"
    | "note"
    | "loadKg"
    | "setLoadsKg"
    | "bands"
    | "timed"
  >
>;

type LoadMode = "all" | "each";

const LABEL = "text-[13px] uppercase tracking-wider text-[#a1a1a6]";

/** One headed part of the open card, under a thin line: SETS & REPS, KG, REST, NOTE. */
export const CardSection = ({
  title,
  right,
  children,
}: {
  title: string;
  /** Sits right of the heading, like the rest lock */
  right?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <View className="gap-3 pt-4" style={{ borderTopWidth: 1, borderTopColor: "#3a3a39" }}>
    <View className="flex-row items-center gap-2 min-h-7">
      <P
        className="flex-1 text-[12px] uppercase tracking-[1.2px] text-[#a1a1a6]"
        fontFamily="Rubik-SemiBold"
        accessibilityRole="header"
      >
        {title}
      </P>
      {right}
    </View>
    {children}
  </View>
);

const LOAD_MODES = optionsOf<LoadMode>({ all: "All sets", each: "Each set" });

const asLoad = (ids: string[]): Load => ({
  loadKg: null,
  bands: ids.map(equipmentId => ({ equipmentId, wraps: 1 as const })),
});

/**
 * The routine's load: one kg and bands for every set, or ("Each set") a kg and bands per set, like a
 * ladder. These are the sets' starting load; the workout can still change any set.
 */
const LoadFields = ({
  item,
  loadStyle,
  onBar,
  bands,
  onAddBands,
  onChange,
}: {
  item: SelectTemplateItem;
  loadStyle: LoadStyle;
  /** A barbell exercise: the plates leave out the bar */
  onBar: boolean;
  bands: SelectEquipment[];
  onAddBands: () => void;
  onChange: (changes: Changes) => void;
}) => {
  const loads = loadsFor(item.loadKg, item.setLoadsKg, item.sets);
  const bandLists = bandsFor(item.bands, item.sets) ?? loads.map(() => []);
  const differs =
    parseSetLoads(item.setLoadsKg) != null || (parseSetBands(item.bands)?.length ?? 0) > 1;
  const [mode, setMode] = useState<LoadMode>(differs ? "each" : "all");
  // One step for every set's − / +
  const [step, setStep] = useState<number>(KG_STEP);
  const label = loadStyle === "bodyweight" ? "Added kg" : "Kg";
  const each = mode === "each" && item.sets > 1;

  const saveBands = (i: number, load: Load) => {
    const next = [...bandLists];
    next[i] = load.bands.map(b => b.equipmentId);
    const bandsChange = { bands: setBandsText(each ? next : [next[0]]) };
    // A first band replaces the set's kg; removing it later doesn't bring the kg back
    const picked = (bandLists[i]?.length ?? 0) === 0 && next[i].length > 0;
    if (!picked) return onChange(bandsChange);
    if (!each) return onChange({ ...bandsChange, loadKg: null });
    const all = [...loads];
    all[i] = null;
    onChange({ ...bandsChange, ...setLoadsChanges(all) });
  };
  /** The set's picked bands from the library; archived ones can't be shown */
  const pickedFor = (i: number) =>
    (bandLists[i] ?? []).flatMap(id => bands.find(b => b.id === id) ?? []);

  return (
    <CardSection title={label}>
      {item.sets > 1 && (
        <SlidingTabs
          options={LOAD_MODES}
          value={each ? "each" : "all"}
          fontSize={14}
          onChange={next => {
            // Back to one load: every set takes set 1's
            if (next === "all")
              onChange({
                loadKg: loads[0],
                setLoadsKg: null,
                bands: setBandsText([bandLists[0] ?? []]),
              });
            setMode(next);
          }}
        />
      )}
      {each ? (
        <>
          <P className="text-[13px] text-[#a1a1a6]">
            {label} and bands per set<P className="text-[13px] text-[#6b6b70]"> · optional</P>
          </P>
          <KgStepChips value={step} onChange={setStep} />
          {loads.map((kg, i) => (
            <View
              key={`${i}-${item.sets}`}
              className="gap-2 pt-3"
              style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
            >
              {/* Centred and bigger than the section labels, so each set reads as its own block */}
              <P
                className="text-[17px] text-center uppercase tracking-widest text-[#E5E5E7]"
                fontFamily="Rubik-Bold"
                accessibilityRole="header"
              >
                Set {i + 1}
              </P>
              {pickedFor(i).length > 0 ? (
                <PickedBands compact bands={pickedFor(i)} />
              ) : (
                <KgPicker
                  compact
                  step={step}
                  value={kg}
                  style={loadStyle}
                  onBar={onBar}
                  onChange={next => {
                    const all = [...loads];
                    all[i] = next;
                    onChange(setLoadsChanges(all));
                  }}
                />
              )}
              <BandChips
                bands={bands}
                value={asLoad(bandLists[i] ?? [])}
                onChange={load => saveBands(i, load)}
                onAddBands={onAddBands}
              />
            </View>
          ))}
        </>
      ) : (
        <>
          {pickedFor(0).length > 0 ? (
            <PickedBands bands={pickedFor(0)} />
          ) : (
            <KgPicker
              value={item.loadKg}
              style={loadStyle}
              onBar={onBar}
              onChange={loadKg => onChange({ loadKg })}
            />
          )}
          <BandChips
            bands={bands}
            value={asLoad(bandLists[0] ?? [])}
            onChange={load => saveBands(0, load)}
            onAddBands={onAddBands}
          />
        </>
      )}
    </CardSection>
  );
};

/** A step row: the label left, then − / the number / + (hold to repeat), then an optional chip. */
export const StepRow = ({
  label,
  text,
  empty,
  onStep,
  canLess,
  canMore,
  right,
  tone,
  width = 56,
}: {
  label: string;
  text: string;
  empty: boolean;
  onStep: (dir: 1 | -1) => void;
  canLess: boolean;
  canMore: boolean;
  /** Sits after the +; rows of one block get the same width so the numbers line up */
  right?: React.ReactNode;
  /** Editing several items: "mixed" is a grey, smaller "Mixed"; "touched" is light blue */
  tone?: "mixed" | "touched";
  /** The number's slot; wider for text like "No change" */
  width?: number;
}) => {
  const { style: nudgeStyle, nudge } = useStepNudge(6);
  return (
    <View className="flex-row items-center gap-2">
      <P className="flex-1 text-[15px] text-[#E5E5E7]">{label}</P>
      <StepButton
        icon="remove"
        label={`${label} less`}
        size={36}
        disabled={!canLess}
        onStep={() => {
          nudge(-1);
          onStep(-1);
        }}
      />
      <Animated.View style={[{ width, alignItems: "center" }, nudgeStyle]}>
        <P
          className={tone === "mixed" ? "text-[15px]" : "text-[20px]"}
          fontFamily="Rubik-SemiBold"
          numberOfLines={1}
          style={{
            color: tone === "touched" ? "#64D2FF" : tone === "mixed" || empty ? "#6b6b70" : "#fff",
          }}
          accessibilityLabel={`${label} ${empty ? "empty" : text}`}
        >
          {text}
        </P>
      </Animated.View>
      <StepButton
        icon="add"
        label={`${label} more`}
        size={36}
        disabled={!canMore}
        onStep={() => {
          nudge(1);
          onStep(1);
        }}
      />
      {right !== undefined && <View className="items-end w-[44px]">{right}</View>}
    </View>
  );
};

/** The MAX chip after the max row: on, the top of the range is "as many as you can". */
export const MaxChip = ({ on, onPress }: { on: boolean; onPress: () => void }) => (
  <Pressable
    accessibilityRole="switch"
    accessibilityState={{ checked: on }}
    accessibilityLabel="As many as you can"
    hitSlop={6}
    onPress={onPress}
    className={`rounded-[8px] px-1.5 py-1 overflow-hidden ${on ? "bg-[#0A84FF]" : "bg-[#3a3a39]"}`}
  >
    {on && <LivingFace radius={8} scale={0.4} />}
    <P className={`text-[11px] ${on ? "text-white" : "text-[#a1a1a6]"}`} fontFamily="Rubik-Bold">
      MAX
    </P>
  </Pressable>
);

const SAVE_AFTER_MS = 400;
/** How far one − / + moves a target, per kind; distance is typed */
const TARGET_STEP: Record<Exclude<ExerciseKind, "distance">, number> = {
  reps: 1,
  time: 5,
  duration: 1,
};

/**
 * Sets and the target range as − / + rows (hold to repeat). The rows change at once and save once
 * the steps stop, not on every step. A distance keeps typed km fields: its targets are kept in
 * metres and a step that suits a 5 km run doesn't suit a 400 m sprint. Reps pick a goal instead;
 * their min / max rows sit behind "Custom range". A warm-up row is plain seconds instead.
 */
const SetsRepsFields = ({
  item,
  kind,
  unit,
  warmup,
  secondsOnly = false,
  perSide,
  onChange,
}: {
  item: SelectTemplateItem;
  kind: ExerciseKind;
  unit: string;
  /** In the Warm-up section: one seconds row, no goals or min / max */
  warmup: boolean;
  /** A closed warm-up card: only its seconds row; sets wait for the open card */
  secondsOnly?: boolean;
  perSide: boolean;
  onChange: (changes: Changes) => void;
}) => {
  const fromItem = (): Targets => ({ sets: item.sets, min: item.targetMin, max: item.targetMax });
  const [shown, setShown] = useState<Targets>(fromItem);
  const latest = useRef(shown);
  const saved = useRef(shown);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const change = useRef(onChange);
  change.current = onChange;

  // Follows targets saved from elsewhere (a typed km field), field by field, so a step still
  // waiting for its save isn't dropped
  useEffect(() => {
    const next = fromItem();
    const s = saved.current;
    const l = latest.current;
    if (next.sets !== s.sets || next.min !== s.min || next.max !== s.max) {
      saved.current = next;
      latest.current = {
        sets: next.sets !== s.sets ? next.sets : l.sets,
        min: next.min !== s.min ? next.min : l.min,
        max: next.max !== s.max ? next.max : l.max,
      };
      setShown(latest.current);
    }
  }, [item.sets, item.targetMin, item.targetMax]);

  const save = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const t = latest.current;
    const s = saved.current;
    const changes: Changes = {
      ...(t.sets !== s.sets ? { sets: t.sets } : {}),
      ...(t.min !== s.min ? { targetMin: t.min } : {}),
      ...(t.max !== s.max ? { targetMax: t.max } : {}),
    };
    saved.current = t;
    if (Object.keys(changes).length) change.current(changes);
  };
  // Closing the card mid-step still saves
  useEffect(() => () => save(), []);

  const set = (next: Targets, now = false) => {
    latest.current = next;
    setShown(next);
    if (now) return save();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_AFTER_MS);
  };
  const step = (field: TargetField, dir: 1 | -1) => {
    const next = stepTargets(
      latest.current,
      field,
      dir,
      kind === "distance" ? 1 : TARGET_STEP[kind]
    );
    const t = latest.current;
    if (next.sets === t.sets && next.min === t.min && next.max === t.max) return;
    Haptics.selectionAsync().catch(() => {});
    set(next);
  };

  // Reps pick a rep goal, holds a hold goal; other kinds keep plain min / max rows
  const goalKind = kind === "reps" || kind === "time" ? kind : null;
  const goal = goalOf(shown.min, shown.max, goalKind ?? "reps");
  // Open when the range fits no goal; stays open if stepping lands on one
  const [customOpen, setCustomOpen] = useState(
    () => goalOf(item.targetMin, item.targetMax, goalKind ?? "reps") === "custom"
  );
  const pick = (g: Goal) => set({ ...latest.current, min: GOALS[g].min, max: GOALS[g].max }, true);

  const hasMax = kind === "reps" || kind === "time";
  const isMax = shown.max === MAX_TARGET;
  const text = (n: number | null) => (n == null ? "–" : String(n));
  const label = (bound: string) => `${bound} ${unit}`;

  const shownKm = (n: number | null) => (n == null ? "" : `${Math.round(n / 10) / 100}`);
  const savedKm = (typed: string) => {
    const n = toNumber(typed);
    return n == null ? null : Math.round(n * 1000);
  };

  const setsRow = (
    <StepRow
      label="Sets"
      text={String(shown.sets)}
      empty={false}
      onStep={dir => step("sets", dir)}
      canLess={shown.sets > 1}
      canMore={shown.sets < SETS_MAX}
      right={hasMax ? null : undefined}
    />
  );
  const rangeRows = (
    <>
      <StepRow
        label={label("Min")}
        text={text(shown.min)}
        empty={shown.min == null}
        onStep={dir => step("min", dir)}
        canLess={shown.min != null}
        canMore={shown.min == null || shown.min < MAX_TARGET - 1}
        right={hasMax ? null : undefined}
      />
      <StepRow
        label={label("Max")}
        // On, the blue MAX chip says it: the number slot stays blank instead of a second MAX
        text={isMax ? "" : text(shown.max)}
        empty={shown.max == null}
        onStep={dir => step("max", dir)}
        canLess={!isMax && shown.max != null}
        canMore={!isMax && (shown.max == null || shown.max < MAX_TARGET - 1)}
        right={
          hasMax ? (
            <MaxChip
              on={isMax}
              onPress={() => set({ ...latest.current, max: isMax ? null : MAX_TARGET }, true)}
            />
          ) : undefined
        }
      />
    </>
  );

  // A warm-up is just seconds. A reps or minutes row shows its time and becomes a timed row (the
  // warm-up timer's seconds) at the first step; distance keeps its km fields
  if (warmup && kind !== "distance") {
    const asTime = kind === "time";
    const secs = asTime
      ? shown.max === MAX_TARGET
        ? null
        : (shown.max ?? shown.min)
      : toTimedTarget(kind, shown.min, shown.max, perSide).targetMax;
    // A timed per-side row stores both sides' seconds together; it shows and steps each side's,
    // as its set rows in the workout show them ("30 s each side" for 60)
    const bothSides = perSide && (item.timed || !asTime);
    const shownSecs = bothSides && secs != null ? eachSideSeconds(secs) : secs;
    const stepSecs = (dir: 1 | -1) => {
      const next = stepTimedSeconds(secs, dir, bothSides);
      if (next === secs) return;
      Haptics.selectionAsync().catch(() => {});
      if (asTime) set({ ...latest.current, min: next, max: next });
      else change.current({ timed: true, targetMin: next, targetMax: next });
    };
    const secondsRow = (
      <StepRow
        label={perSide ? "Seconds, each side" : "Seconds"}
        text={text(shownSecs)}
        empty={secs == null}
        onStep={stepSecs}
        canLess={shownSecs == null || shownSecs > 5}
        canMore={secs == null || stepTimedSeconds(secs, 1, bothSides) !== secs}
        right={hasMax ? null : undefined}
      />
    );
    if (secondsOnly) return secondsRow;
    return (
      <CardSection title="Sets & seconds">
        {setsRow}
        {secondsRow}
      </CardSection>
    );
  }

  if (goalKind)
    return (
      <>
        <CardSection title="Sets">{setsRow}</CardSection>
        <CardSection title="What are you training?">
          <RepGoalTiles
            kind={goalKind}
            selected={goal === "custom" ? null : goal}
            onPick={pick}
            customOpen={customOpen}
            onToggleCustom={() => setCustomOpen(o => !o)}
          />
          {customOpen && rangeRows}
        </CardSection>
      </>
    );

  return (
    <CardSection title={`Sets & ${unit}`}>
      {setsRow}
      {kind === "distance" ? (
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Field
              label="Min km"
              keyboardType="decimal-pad"
              placeholder="optional"
              defaultValue={shownKm(item.targetMin)}
              onEndEditing={e => onChange({ targetMin: savedKm(e.nativeEvent.text) })}
            />
          </View>
          <View className="flex-1">
            <Field
              label="Max km"
              keyboardType="decimal-pad"
              placeholder="optional"
              defaultValue={shownKm(item.targetMax)}
              onEndEditing={e => onChange({ targetMax: savedKm(e.nativeEvent.text) })}
            />
          </View>
        </View>
      ) : (
        rangeRows
      )}
    </CardSection>
  );
};

/**
 * Rest as two wheels. They start locked (dimmed, touches pass through), so a page scroll that lands
 * on them scrolls the page; the lock beside the heading frees them. Mounted with the open card, so
 * every opening starts locked again.
 */
const RestSection = ({
  item,
  onChange,
}: {
  item: SelectTemplateItem;
  onChange: (changes: Changes) => void;
}) => {
  const [locked, setLocked] = useState(true);
  return (
    <CardSection
      title={item.supersetGroup ? "Rest after the group's last exercise" : "Rest between sets"}
      right={
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Rest wheels locked"
          accessibilityState={{ checked: locked }}
          onPress={() => setLocked(l => !l)}
          hitSlop={6}
          className="flex-row items-center gap-1 px-2 h-7 rounded-[8px]"
          style={{ backgroundColor: locked ? "#3a2f12" : "#3a3a39" }}
        >
          <Icon
            name={locked ? "lock" : "unlock"}
            size={13}
            color={locked ? "#FFD60A" : "#FFFFFF"}
          />
          <P
            className="text-[12px]"
            fontFamily="Rubik-SemiBold"
            style={{ color: locked ? "#FFD60A" : "#FFFFFF" }}
          >
            {locked ? "Tap to unlock" : "Tap to lock"}
          </P>
        </Pressable>
      }
    >
      <P className="text-[13px] text-[#6b6b70] text-center">0:00 for none</P>
      <View pointerEvents={locked ? "none" : "auto"} style={{ opacity: locked ? 0.55 : 1 }}>
        <RestPicker
          value={item.restSec}
          onChange={restSec => restSec !== item.restSec && onChange({ restSec })}
        />
      </View>
    </CardSection>
  );
};

/** The live summary under an exercise's name: "3 × 8–12 · 20 kg · 3 min". */
export const cardSummary = (
  item: SelectTemplateItem,
  exercise: SelectExercise | undefined,
  bandNames: Map<string, string>
) =>
  formatTarget(
    (exercise?.kind ?? "reps") as ExerciseKind,
    item.sets,
    item.targetMin,
    item.targetMax,
    item.restSec,
    {
      kg: item.loadKg,
      style: (exercise?.loadStyle ?? "bodyweight") as LoadStyle,
      perSet: item.setLoadsKg,
      bands: item.bands,
      bandNames,
    },
    item.timed && !!exercise?.perSide
  );

/** Done on an open card: the focused field saves as the keyboard closes, then the card closes. */
export const DoneButton = ({ onDone }: { onDone: () => void }) => (
  <RealButton
    variant="success"
    size="pillSm"
    icon="check"
    title="Done"
    onPress={() => {
      Keyboard.dismiss();
      requestAnimationFrame(onDone);
    }}
  />
);

/**
 * An open card's header: the name, the live summary and Done. The page also pins a copy of it under
 * the hero while you scroll through the card's long body.
 */
export const OpenCardHeader = ({
  name,
  summary,
  onDone,
  supersetGroup = null,
}: {
  name: string;
  summary: string;
  onDone: () => void;
  /** Shown only on the pinned copy; the card's own header already has the letter */
  supersetGroup?: string | null;
}) => (
  <View className="flex-row items-center gap-2">
    {supersetGroup && (
      <View className="items-center justify-center rounded-md size-6 bg-[#3a3a39]">
        <P className="text-[13px]" fontFamily="Rubik-SemiBold">
          {supersetGroup}
        </P>
      </View>
    )}
    <View className="flex-1">
      {/* The full name, wrapping, so long ones ("Handstand mobility shoulder stretch") read whole */}
      <P className="text-[17px]">{name}</P>
      <P className="text-sm text-[#a1a1a6]" numberOfLines={2}>
        {summary}
      </P>
    </View>
    <DoneButton onDone={onDone} />
  </View>
);

/** A progression suggestion's green (spec 22) */
const STEP_GREEN = "#30D158";

export const TemplateItemCard = ({
  item,
  exercise,
  selected,
  selecting,
  selectable = true,
  open,
  onToggleOpen,
  onToggleSelect,
  onChange,
  onMove,
  onRemove,
  onCopy,
  canMoveUp,
  canMoveDown,
  bands,
  bandNames,
  onAddBands,
  prep = false,
  targetHint,
  stepHint,
  groupRow = false,
  planningOnly = false,
  onInfo,
}: {
  item: SelectTemplateItem;
  exercise: SelectExercise | undefined;
  selected: boolean;
  /** Select mode: the card shows a select circle and a tap selects it */
  selecting: boolean;
  /** False for the card whose setup is being copied: it can't be picked as a target */
  selectable?: boolean;
  /** Owned by the page, so the card stays open when a section change remounts it */
  open: boolean;
  onToggleOpen: () => void;
  onToggleSelect: () => void;
  onChange: (changes: Changes) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  /** "Copy to…": picks other exercises to take this one's sets, reps and rest */
  onCopy: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  /** The user's bands to pick from (archived ones left out) */
  bands: SelectEquipment[];
  /** Every band's name, archived too, for the summary */
  bandNames: Map<string, string>;
  onAddBands: () => void;
  /** It warms up the exercise right after it (see prepExercises): a flame before its name */
  prep?: boolean;
  /** Another routine changed this exercise's target more recently (workout/targetHint) */
  targetHint?: { text: string; use: string; onUse: () => void; onDismiss: () => void };
  /**
   * A progression suggestion for this row (spec 22): "▲ Ready for Wall HSPU" with Use and Not yet.
   * It sits where targetHint does, and the hint waits while it shows.
   */
  stepHint?: { text: string; onUse: () => void; onNotYet: () => void };
  /**
   * A synced copy of an exercise group's row (spec 20): its section belongs to the group, and a
   * removed copy would come back at the next sync, so it hides the section tabs and Remove
   */
  groupRow?: boolean;
  /**
   * A group's own row on its page (spec 20): only what the group plans. kg and bands stay per
   * routine, the section belongs to the group, and Copy to… and Remove have no routine to act in
   */
  planningOnly?: boolean;
  /** Opens the library's info page for the exercise: how to do it, mistakes, benefits */
  onInfo?: () => void;
}) => {
  const kind = (exercise?.kind ?? "reps") as ExerciseKind;
  const unit =
    kind === "reps" ? "reps" : kind === "time" ? "seconds" : kind === "distance" ? "km" : "minutes";
  const loadStyle = (exercise?.loadStyle ?? "bodyweight") as LoadStyle;
  const onBar = !!exercise && usesBar(loadStyle, exerciseInfo(exercise).equipment);
  const warmup = item.section === "warmup";
  const summary = cardSummary(item, exercise, bandNames);

  return (
    // Lift on an outer view: the card's overflow-hidden would clip the shadow on iOS
    <View className="rounded-[18px] bg-[#2c2c2b]" style={cardLift}>
      {/* Selecting the card for a superset sends a select ring out from it */}
      <SelectRing selected={selected} color="#0A84FF" radius={18} />
      {/* Selected look via style, not a toggled className, with a constant border width */}
      <View
        className="rounded-[18px] overflow-hidden"
        style={{
          borderWidth: 2,
          borderColor: selected ? "#0A84FF" : "transparent",
          backgroundColor: selected ? "#1c2a3d" : "#2c2c2b",
        }}
      >
        <View className="flex-row items-center gap-2 pl-3 pr-2 min-h-[60px]">
          {/* Only while selecting, so it can't be mistaken for a "done" checkbox */}
          {selecting && !selectable && (
            <Icon name="copy" size={22} color="#64D2FF" accessibilityLabel="Copying from" />
          )}
          {selecting && selectable && (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel="Select"
              onPress={onToggleSelect}
              hitSlop={8}
            >
              <Icon
                name={selected ? "check-circle" : "circle"}
                size={24}
                color={selected ? "#0A84FF" : "#8e8e93"}
              />
            </Pressable>
          )}
          {item.supersetGroup && (
            <View className="items-center justify-center rounded-md size-6 bg-[#3a3a39]">
              <P className="text-[13px]" fontFamily="Rubik-SemiBold">
                {item.supersetGroup}
              </P>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={selecting ? { checked: selected } : { expanded: open }}
            accessibilityLabel={selecting ? "Select" : open ? "Done editing" : "Edit exercise"}
            disabled={selecting && !selectable}
            onPress={selecting ? onToggleSelect : onToggleOpen}
            className="flex-row items-center flex-1 gap-2 py-2"
          >
            <View className="flex-1">
              <P className="text-[17px]">
                {prep && (
                  <>
                    <Icon
                      name="flame"
                      size={15}
                      color="#FF9F0A"
                      accessibilityLabel="Warm-up for the next exercise"
                    />{" "}
                  </>
                )}
                {exercise?.name ?? "Unknown exercise"}
              </P>
              <P className="text-sm text-[#a1a1a6]" numberOfLines={2}>
                {summary}
              </P>
              {stepHint && !selecting && (
                <View className="flex-row flex-wrap items-center gap-x-2.5 mt-0.5">
                  <View className="flex-row flex-shrink items-center gap-1">
                    <Icon name="arrow-up" size={13} color={STEP_GREEN} />
                    <P className="flex-shrink text-sm" style={{ color: STEP_GREEN }}>
                      {stepHint.text}
                    </P>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Use: ${stepHint.text}`}
                    onPress={stepHint.onUse}
                    hitSlop={8}
                  >
                    <P className="text-sm text-primary" fontFamily="Rubik-Medium">
                      Use
                    </P>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Not yet: keep this exercise as it is"
                    onPress={stepHint.onNotYet}
                    hitSlop={8}
                  >
                    <P className="text-sm text-[#a1a1a6]">Not yet</P>
                  </Pressable>
                </View>
              )}
              {targetHint && !stepHint && !selecting && (
                <View className="flex-row items-center gap-x-2.5 mt-0.5">
                  <P className="flex-shrink text-sm text-[#a1a1a6]">{targetHint.text}</P>
                  <Pressable accessibilityRole="button" onPress={targetHint.onUse} hitSlop={8}>
                    <P className="text-sm text-primary" fontFamily="Rubik-Medium">
                      {targetHint.use}
                    </P>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Keep this routine's target"
                    onPress={targetHint.onDismiss}
                    hitSlop={8}
                    className="ml-auto"
                  >
                    <Icon name="close" size={14} color="#6b6b6e" />
                  </Pressable>
                </View>
              )}
            </View>
            {!selecting &&
              (open ? (
                <DoneButton onDone={onToggleOpen} />
              ) : (
                <View className="flex-row items-center gap-1 px-2.5 h-8 rounded-[10px] bg-[#3a3a39]">
                  <Icon name="edit" size={15} color="#fff" />
                  <P className="text-[14px] text-white" fontFamily="Rubik-Medium">
                    Edit
                  </P>
                </View>
              ))}
          </Pressable>
          <View className="w-px h-8 bg-[#3a3a39]" />
          {/* Two separate keys with a gap, big enough to hit without nudging the other */}
          <View className="items-center gap-1.5">
            <Pressable
              accessibilityLabel="Move up"
              disabled={!canMoveUp}
              onPress={() => onMove(-1)}
              hitSlop={{ left: 6, right: 6, top: 6 }}
              className="items-center justify-center w-10 h-8 rounded-[9px] bg-[#3a3a39]"
              style={{ opacity: canMoveUp ? 1 : 0.25 }}
            >
              <Icon name="arrow-up" size={20} color="#E5E5E7" />
            </Pressable>
            <Pressable
              accessibilityLabel="Move down"
              disabled={!canMoveDown}
              onPress={() => onMove(1)}
              hitSlop={{ left: 6, right: 6, bottom: 6 }}
              className="items-center justify-center w-10 h-8 rounded-[9px] bg-[#3a3a39]"
              style={{ opacity: canMoveDown ? 1 : 0.25 }}
            >
              <Icon name="arrow-down" size={20} color="#E5E5E7" />
            </Pressable>
          </View>
        </View>
        {/* A warm-up's seconds are what gets changed most, so a closed warm-up card shows them */}
        {!open && !selecting && warmup && kind !== "distance" && (
          <View className="px-4 pb-4">
            <SetsRepsFields
              item={item}
              kind={kind}
              unit={unit}
              warmup
              secondsOnly
              perSide={!!exercise?.perSide}
              onChange={onChange}
            />
          </View>
        )}
        {open && (
          <View className="gap-4 px-4 pb-4">
            {onInfo && exercise && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`About ${exercise.name}`}
                onPress={onInfo}
                hitSlop={6}
                className="self-start active:opacity-60"
              >
                <P className="text-[15px] text-primary" fontFamily="Rubik-Medium">
                  About this exercise ›
                </P>
              </Pressable>
            )}
            {!groupRow && !planningOnly && (
              // The line sits closer to its tabs than the body's gap-4
              <View className="gap-2">
                <SlidingTabs
                  options={optionsOf(SECTION_LABEL)}
                  value={item.section as Section}
                  // Warm-ups have no rest, so a move to Warm-up drops it
                  onChange={section =>
                    onChange(section === "warmup" ? { section, restSec: null } : { section })
                  }
                />
                <SectionHelpLine section={item.section as Section} />
              </View>
            )}
            <SetsRepsFields
              item={item}
              kind={kind}
              unit={unit}
              warmup={warmup}
              perSide={!!exercise?.perSide}
              onChange={onChange}
            />
            {plansLoad(kind, loadStyle) && !planningOnly && (
              <LoadFields
                item={item}
                loadStyle={loadStyle}
                onBar={onBar}
                bands={bands}
                onAddBands={onAddBands}
                onChange={onChange}
              />
            )}
            {/* The exercise's plan: a weighted work exercise's kg climb, shared by every routine */}
            {plansLoad(kind, loadStyle) && !planningOnly && !warmup && exercise && (
              <PresetPlanSection exercise={exercise} targetMin={item.targetMin} />
            )}
            {/* Warm-ups have no rest timer */}
            {!warmup && <RestSection item={item} onChange={onChange} />}
            <CardSection title="Note">
              <Field
                accessibilityLabel="Note"
                placeholder="e.g. elbows tucked, 55 cm from wall"
                defaultValue={item.note ?? ""}
                onEndEditing={e => onChange({ note: e.nativeEvent.text.trim() || null })}
              />
            </CardSection>
            {/* Done sits in the header, which stays pinned while the card is open */}
            {!planningOnly && (
              <View className="flex-row gap-2">
                {!groupRow && (
                  <RealButton
                    variant="danger"
                    size="pillSm"
                    icon="trash"
                    title="Remove"
                    onPress={onRemove}
                  />
                )}
                <RealButton
                  variant="neutral"
                  size="pillSm"
                  icon="copy"
                  title="Copy to…"
                  onPress={onCopy}
                />
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
};
