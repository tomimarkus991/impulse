import { Icon } from "../ui/Icon";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { ExerciseKind, LoadStyle, SelectEquipment, Side } from "../../db/types";
import { draftSnapshot, isChanged } from "../../workout/draftChanged";
import { formatLoad } from "../../workout/formatSet";
import { formatSeconds } from "../../workout/formatTarget";
import {
  addBlock,
  addOnTypes,
  Block,
  BlockSet,
  blockLoadChange,
  blockSize,
  blockType,
  BlockType,
  editorInitial,
  groupStart,
  Load,
  removeBlock,
  resolvedLoads,
  setBlockLoad,
  setStartLoad,
  setWarmup,
  SideGroup,
  toDraft,
  updateBlock,
} from "../../workout/setBlocks";
import {
  assistSide,
  hintedStyle,
  isStyleTag,
  parseSetTags,
  serializeSetTags,
  type SetTags,
  STYLE_TAGS,
  StyleTag,
  styleTagsFor,
  TAG_COLOR,
  TAG_ICON,
  TAG_LABEL,
  withAssist,
} from "../../workout/setTags";
import type { SetDraft } from "../../workout/types";
import type { ExerciseSetting, SetSettings } from "../../workout/settings";
import { SettingsStrip } from "./SettingsStrip";
import { AssistSides, FeltFields, StyleHint, TagChip, TagHeading } from "./SetNoteSheet";
import { P } from "../P";
import { Field } from "../ui/Field";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { RollingNumber } from "../ui/RollingNumber";
import { Sheet } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";
import { stepLoad, TIME_STEPS, timeStepLabel } from "../../workout/loadCard";
import { StepChips } from "../ui/StepChips";
import { HINTS } from "../../workout/hints";
import { useHint } from "../hints/useHint";
import { SLIDE_IN_MS, useAfter } from "../hints/useAfter";
import { HintMark } from "../hints/CoachMark";
import { LoadCard } from "./LoadCard";
import { LoadPanel } from "./LoadPanel";
import { ReserveChips } from "./ReserveChips";

export const BLOCK_COLOR: Record<BlockType, string> = {
  full: "#0A84FF",
  partial: "#FF9F0A",
  negative: "#BF5AF2",
  drop: "#40C8E0",
};
const BLOCK_LABEL: Record<Block["kind"], string> = {
  full: "Full",
  partial: "Partial",
  negative: "Negative",
};
const SIDE_LABEL: Record<Side, string> = { both: "", left: "Left", right: "Right" };
// Each side its own colour, so the switch and the side being edited can't be mixed up
const SIDE_COLOR: Record<Side, { bg: string; text: string }> = {
  both: { bg: "#3a3a39", text: "#fff" },
  left: { bg: "#0A84FF", text: "#fff" },
  right: { bg: "#FF9F0A", text: "#2a1700" },
};

/** A side's total under its tab: "8 reps", "0:45". */
const sideTotal = (g: SideGroup, kind: ExerciseKind) => {
  if (kind === "reps") return `${g.blocks.reduce((n, b) => n + (b.reps ?? 0), 0)} reps`;
  return formatSeconds(g.blocks.reduce((n, b) => n + (b.seconds ?? 0), 0));
};

/** Left | Right for per-side exercises: one side at a time, each tab showing its side's total. */
const SideSwitch = ({
  groups,
  kind,
  value,
  onChange,
}: {
  groups: SideGroup[];
  kind: ExerciseKind;
  value: Side;
  onChange: (side: Side) => void;
}) => (
  <View className="flex-row p-[3px] rounded-[12px] bg-[#2c2c2b]" accessibilityRole="tablist">
    {groups.map(g => {
      const on = g.side === value;
      return (
        <Pressable
          key={g.side}
          accessibilityRole="tab"
          accessibilityState={{ selected: on }}
          accessibilityLabel={`${SIDE_LABEL[g.side]} side, ${sideTotal(g, kind)}`}
          onPress={() => onChange(g.side)}
          className="items-center flex-1 py-1.5 rounded-[9px]"
          style={{ backgroundColor: on ? SIDE_COLOR[g.side].bg : "transparent" }}
        >
          <P
            className="text-[16px]"
            fontFamily="Rubik-Bold"
            style={{ color: on ? SIDE_COLOR[g.side].text : "#8e8e93" }}
          >
            {SIDE_LABEL[g.side]}
          </P>
          <P
            className="text-[12px]"
            fontFamily="Rubik-Medium"
            style={{ color: on ? SIDE_COLOR[g.side].text : "#6b6b6e" }}
          >
            {sideTotal(g, kind)}
          </P>
        </Pressable>
      );
    })}
  </View>
);

type BlockPatch = Partial<Pick<Block, "reps" | "seconds">>;

/**
 * Which block's own load (a drop) the inline panel edits. A side's starting load is typed in
 * the weight card itself.
 */
type LoadTarget = { side: Side; key: number };

const valueText = (b: Block, kind: ExerciseKind) =>
  kind === "reps"
    ? `${b.reps ?? 0}`
    : kind === "time"
      ? formatSeconds(b.seconds ?? 0)
      : `${Math.round((b.seconds ?? 0) / 60)} min`;

/** The reps/seconds step of a block's main stepper. */
const stepValue = (b: Block, kind: ExerciseKind, dir: 1 | -1, timeStep: number): BlockPatch =>
  kind === "reps"
    ? { reps: Math.max(0, (b.reps ?? 0) + dir) }
    : { seconds: Math.max(0, (b.seconds ?? 0) + dir * (kind === "time" ? timeStep : 60)) };

/** A thin bar showing the set's block mix, each block as wide as its reps or seconds. */
const MixBar = ({ state }: { state: BlockSet }) => (
  <View className="flex-row h-2 gap-0.5 overflow-hidden rounded-full">
    {state.groups.flatMap(g =>
      g.blocks.map(b => (
        <View
          key={`${g.side}-${b.key}`}
          style={{ flex: blockSize(b), backgroundColor: BLOCK_COLOR[blockType(b)] }}
        />
      ))
    )}
  </View>
);

/** A negative's seconds per rep, under its reps. */
const NegativeSeconds = ({
  block,
  onStepSeconds,
  inset,
}: {
  block: Block;
  onStepSeconds: (dir: 1 | -1) => void;
  inset?: boolean;
}) => (
  <View className={`flex-row items-center gap-2 ${inset ? "justify-end pr-9" : "justify-center"}`}>
    <P className="text-[13px] text-[#a1a1a6]">seconds per rep</P>
    <StepButton icon="remove" label="Fewer seconds" size={30} onStep={() => onStepSeconds(-1)} />
    <RollingNumber value={block.seconds ? `${block.seconds} s` : "—"} distance={8}>
      {v => (
        <P className="text-base min-w-[44px] text-center" fontFamily="Rubik-Medium">
          {v}
        </P>
      )}
    </RollingNumber>
    <StepButton icon="add" label="More seconds" size={30} onStep={() => onStepSeconds(1)} />
  </View>
);

/** A side's first block: the number that matters most, big, with big − / +. */
const BigBlock = ({
  block,
  kind,
  canRemove,
  onStep,
  onStepSeconds,
  onRemove,
}: {
  block: Block;
  kind: ExerciseKind;
  canRemove: boolean;
  onStep: (dir: 1 | -1) => void;
  onStepSeconds: (dir: 1 | -1) => void;
  onRemove: () => void;
}) => {
  const color = BLOCK_COLOR[blockType(block)];
  const label =
    kind === "reps" ? `${BLOCK_LABEL[block.kind].toLowerCase()} reps` : BLOCK_LABEL[block.kind];
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between py-1">
        <StepButton icon="remove" label="Less" size={56} onStep={() => onStep(-1)} />
        <View className="items-center flex-1">
          <RollingNumber value={valueText(block, kind)} distance={20}>
            {v => (
              <P
                className="text-[56px] leading-[64px] text-white text-center"
                fontFamily="Rubik-ExtraBold"
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {v}
              </P>
            )}
          </RollingNumber>
          <View className="flex-row items-center gap-1.5">
            <P className="text-[14px]" fontFamily="Rubik-SemiBold" style={{ color }}>
              {label}
            </P>
            {canRemove && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove block"
                onPress={onRemove}
                hitSlop={10}
              >
                <Icon name="close" size={16} color="#8e8e93" />
              </Pressable>
            )}
          </View>
        </View>
        <StepButton icon="add" label="More" size={56} onStep={() => onStep(1)} />
      </View>
      {kind === "reps" && block.kind === "negative" && (
        <NegativeSeconds block={block} onStepSeconds={onStepSeconds} />
      )}
    </View>
  );
};

const BlockRow = ({
  block,
  kind,
  loadChange,
  loadStyle,
  bandNames,
  canRemove,
  onStep,
  onStepSeconds,
  onEditLoad,
  onRemove,
}: {
  block: Block;
  kind: ExerciseKind;
  loadChange: Load | null;
  loadStyle: LoadStyle;
  bandNames: Map<string, string>;
  canRemove: boolean;
  onStep: (dir: 1 | -1) => void;
  onStepSeconds: (dir: 1 | -1) => void;
  onEditLoad: () => void;
  onRemove: () => void;
}) => {
  const type = blockType(block);
  const color = BLOCK_COLOR[type];
  const perRep = kind === "reps" && block.kind === "negative";
  return (
    <View
      className="gap-2 py-2.5 pl-3 pr-2 rounded-[14px] bg-[#2c2c2b]"
      style={{ borderLeftWidth: 4, borderLeftColor: color }}
    >
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          <P className="text-[15px]" fontFamily="Rubik-SemiBold" style={{ color }}>
            {BLOCK_LABEL[block.kind]}
          </P>
          {(type === "drop" || loadChange) && (
            <Pressable accessibilityRole="button" onPress={onEditLoad} hitSlop={6}>
              <P className="text-[13px] text-[#c7c7cc]">
                ↓ {formatLoad(loadChange ?? block.load!, loadStyle, bandNames)} ✎
              </P>
            </Pressable>
          )}
        </View>
        <StepButton icon="remove" label="Less" size={36} onStep={() => onStep(-1)} />
        <RollingNumber value={valueText(block, kind)} distance={10}>
          {v => (
            <P className="text-xl min-w-[56px] text-center" fontFamily="Rubik-SemiBold">
              {v}
            </P>
          )}
        </RollingNumber>
        <StepButton icon="add" label="More" size={36} onStep={() => onStep(1)} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove block"
          disabled={!canRemove}
          onPress={onRemove}
          hitSlop={8}
          className="items-center justify-center w-7"
          style={{ opacity: canRemove ? 1 : 0 }}
        >
          <Icon name="close" size={18} color="#8e8e93" />
        </Pressable>
      </View>
      {perRep && <NegativeSeconds block={block} onStepSeconds={onStepSeconds} inset />}
    </View>
  );
};

const ADD_HINT: Record<Exclude<BlockType, "full">, { reps: string; timed: string }> = {
  partial: { reps: "half reps after failure", timed: "shorter range" },
  negative: { reps: "slow way down only", timed: "slow lowering" },
  drop: { reps: "lighter, more reps", timed: "lighter, keep going" },
};

/** An add-on for the set: a lipped tile with its colour, name and what it means. */
const AddTile = ({
  type,
  kind,
  onPress,
}: {
  type: Exclude<BlockType, "full">;
  kind: ExerciseKind;
  onPress: () => void;
}) => {
  const [pressed, setPressed] = useState(false);
  const label = type === "drop" ? "Drop" : BLOCK_LABEL[type];
  const color = BLOCK_COLOR[type];
  const hint = ADD_HINT[type][kind === "reps" ? "reps" : "timed"];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add ${label.toLowerCase()} block, ${hint}`}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      className="flex-1"
    >
      <Lip
        pressed={pressed}
        lip={4}
        sink={2}
        color="#2c2c2b"
        lipColor="#1a1a19"
        radius={13}
        faceClassName="gap-1 p-2.5"
      >
        <View
          className="items-center justify-center rounded-[7px] size-6"
          style={{ backgroundColor: color }}
        >
          {type === "partial" ? (
            <P className="text-[13px] text-[#111]" fontFamily="Rubik-ExtraBold">
              ½
            </P>
          ) : (
            <Icon name={type === "negative" ? "arrow-down" : "trend-down"} size={15} color="#111" />
          )}
        </View>
        <P className="text-[14px] text-white" fontFamily="Rubik-SemiBold">
          {label}
        </P>
        <P className="text-[12px] leading-[15px] text-[#8e8e93]">{hint}</P>
      </Lip>
    </Pressable>
  );
};

/** Small warm-up toggle chip (off by default). */
/** Finish workout's green: the button that marks a set done */
const DONE_GREEN = "#30D158";
const DONE_TEXT = "#06280f";

const WarmupChip = ({ on, onPress }: { on: boolean; onPress: () => void }) => (
  <Pressable
    accessibilityRole="switch"
    accessibilityState={{ checked: on }}
    accessibilityLabel="Warm-up set"
    onPress={onPress}
    hitSlop={6}
  >
    <View
      className="flex-row items-center gap-1 px-3 h-8 rounded-full"
      style={{ backgroundColor: on ? "#FF9F0A" : "#2c2c2b" }}
    >
      <Icon name="flame" size={14} color={on ? "#1a1a19" : "#8e8e93"} />
      <P
        className="text-[13px]"
        fontFamily="Rubik-Medium"
        style={{ color: on ? "#1a1a19" : "#a1a1a6" }}
      >
        Warm-up
      </P>
    </View>
  </Pressable>
);

export const SetEditor = ({
  title,
  kind,
  perSide,
  loadStyle,
  onBar,
  targetMin,
  targetMax,
  timed = false,
  initial,
  settings,
  startSettings,
  bands,
  bandNames,
  onSave,
  onLog,
  logRests,
  onClose,
  onAddBands,
  canWarmup = true,
  loadStepKg,
  onLoadStep,
  timeStepSec,
  onTimeStep,
  onDelete,
  reserve,
}: {
  title: string;
  kind: ExerciseKind;
  perSide: boolean;
  loadStyle: LoadStyle;
  /** A barbell exercise: the plates leave out the bar (see usesBar) */
  onBar: boolean;
  targetMin: number | null;
  targetMax: number | null;
  /** A timed row (warm-up timer): a per-side target is both sides together, so each starts at half */
  timed?: boolean;
  /** The ghost or the confirmed set being edited; null starts from the target. */
  initial: SetDraft | null;
  /** The exercise's settings (spec 26): the same controls as the card's strip, for this set */
  settings?: ExerciseSetting[];
  /** Where those controls start when `initial` has no settings */
  startSettings?: SetSettings;
  bands: SelectEquipment[];
  bandNames: Map<string, string>;
  onSave: (draft: SetDraft) => void;
  /** A planned row only: logs it as done (like its ✓), so Save just keeps the change as the plan */
  onLog?: (draft: SetDraft) => void;
  /** Whether logging this draft starts a rest; the log button says so */
  logRests?: (draft: SetDraft) => boolean;
  onClose: () => void;
  onAddBands: () => void;
  /** Warm-ups come first: false once a work set comes before this one */
  canWarmup?: boolean;
  /** The kg − / + change by on this exercise, and where a new pick is saved */
  loadStepKg: number;
  onLoadStep: (step: number) => void;
  /** The seconds − / + change a timed exercise by, and where a new pick is saved */
  timeStepSec: number;
  onTimeStep: (step: number) => void;
  /** A logged set only: deletes it */
  onDelete?: () => void;
  /**
   * A logged work set's reps-in-reserve answer (spec 33): the chips show under How it felt, and a
   * changed answer is saved with the set (any exit that keeps changes)
   */
  reserve?: {
    kind: ExerciseKind;
    held: number;
    value: number | null;
    onChange: (value: number | null) => void;
  };
}) => {
  // The screen mounts a fresh editor per edit, so the initial state is read once here
  const [state, setState] = useState<BlockSet>(() =>
    editorInitial(initial, kind, perSide, targetMin, targetMax, timed)
  );
  const [loadTarget, setLoadTarget] = useState<LoadTarget | null>(null);
  const [step, setStep] = useState(loadStepKg);
  const [timeStep, setTimeStep] = useState(timeStepSec);
  // The steps coach mark (roadmap 9 ②): a hold's step chips, once the sheet has slid in
  const slidIn = useAfter(SLIDE_IN_MS);
  const stepsHint = useHint("steps", kind === "time" && slidIn);
  const { targetRef: stepsRef } = stepsHint;
  // Per-side exercises show one side at a time; Save waits until the last side has been seen
  const sides = state.groups.length > 1;
  const [side, setSide] = useState<Side>(() => state.groups[0].side);
  const [seen, setSeen] = useState<Set<Side>>(() => new Set([state.groups[0].side]));
  const showSide = (next: Side) => {
    setSide(next);
    setSeen(s => new Set(s).add(next));
  };
  const unseen = state.groups.find(g => !seen.has(g.side));
  // How the reps were done; saved with the set as its tags
  const [style, setStyle] = useState<StyleTag[]>(() => initial?.style ?? []);
  const [pickedStyle, setPickedStyle] = useState<StyleTag | null>(null);
  const [settingValues, setSettingValues] = useState<SetSettings>(
    () => initial?.settings ?? startSettings ?? {}
  );
  // How it felt, where it hurt and the note, right here: they go with the set as its pending tags
  const [felt, setFelt] = useState<SetTags>(() => {
    const picked = parseSetTags(initial?.pending?.tags);
    return { tags: picked.tags.filter(t => !isStyleTag(t)), pain: initial?.pending?.pain ?? [] };
  });
  const [note, setNote] = useState(initial?.pending?.note ?? "");
  // Left off a draft that never had any, so opening and closing the editor changes nothing
  const hasFelt = !!initial?.pending || felt.tags.length > 0 || note.trim() !== "";
  // The settings go in every exit's draft, so a change to a setting alone is kept on swipe-close
  const draft = (): SetDraft => ({
    ...toDraft(state),
    ...(kind === "reps" ? { style } : {}),
    ...(settings?.length ? { settings: settingValues } : {}),
    ...(hasFelt
      ? {
          pending: {
            tags: serializeSetTags(felt),
            note,
            pain: felt.tags.includes("pain") ? felt.pain : [],
          },
        }
      : {}),
  });
  // Swiping the sheet away keeps what was changed, even with a side not viewed yet
  const [opened] = useState(() => draftSnapshot(draft()));
  const [res, setRes] = useState(reserve?.value ?? null);
  /** Keeps a changed reps-in-reserve answer; the set's own changes go through onSave */
  const keepReserve = () => {
    if (reserve && res !== reserve.value) reserve.onChange(res);
  };
  const save = () => {
    keepReserve();
    onSave(draft());
  };
  const dismiss = () => {
    keepReserve();
    return isChanged(opened, draft()) ? onSave(draft()) : onClose();
  };
  // No rest follows the last set, or any set while the workout isn't running: then it just logs
  const rests = !!onLog && !!logRests?.(draft());
  const logButton = (size?: "pillSm") =>
    onLog && (
      <RealButton
        size={size}
        color={DONE_GREEN}
        textColor={DONE_TEXT}
        icon={rests ? "timer" : "check"}
        title={rests ? "Save and start rest" : "Save as done"}
        onPress={() => onLog(draft())}
      />
    );

  const targetLoad = (t: LoadTarget): Load => {
    const start = groupStart(state, t.side);
    const group = state.groups.find(g => g.side === t.side)!;
    const i = group.blocks.findIndex(b => b.key === t.key);
    return resolvedLoads(start, group.blocks)[i] ?? start;
  };
  const changeLoad = (t: LoadTarget, load: Load) =>
    setState(s => setBlockLoad(s, t.side, t.key, load));

  // Reads the block from the latest state, so a held stepper keeps counting
  const stepBlock = (side: Side, key: number, patch: (b: Block) => BlockPatch) =>
    setState(s => {
      const current = s.groups.find(g => g.side === side)?.blocks.find(b => b.key === key);
      return current ? updateBlock(s, side, key, patch(current)) : s;
    });

  const add = (side: Side, type: BlockType) => {
    const { state: next, key } = addBlock(state, side, type, kind);
    setState(next);
    if (type === "drop") setLoadTarget({ side, key });
  };

  const panel = (t: LoadTarget) => (
    <LoadPanel
      key={`${t.side}-${t.key}`}
      title="Drop to"
      value={targetLoad(t)}
      loadStyle={loadStyle}
      bands={bands}
      onChange={load => changeLoad(t, load)}
      onDone={() => setLoadTarget(null)}
      onAddBands={onAddBands}
    />
  );
  const isTarget = (side: Side, key: number) => loadTarget?.side === side && loadTarget.key === key;

  /** A side's starting load: the weight card under its big reps. */
  const startCard = (g: SideGroup) => (
    <LoadCard
      value={g.start}
      loadStyle={loadStyle}
      onBar={onBar}
      bands={bands}
      // Reads the latest start, so a held stepper keeps counting
      step={step}
      onStep={dir =>
        setState(s => setStartLoad(s, g.side, stepLoad(groupStart(s, g.side), dir, step)))
      }
      onStepSize={n => {
        setStep(n);
        onLoadStep(n);
      }}
      onChange={load => setState(s => setStartLoad(s, g.side, load))}
      onAddBands={onAddBands}
    />
  );

  return (
    // As tall as what's in it: a plain set is one big stepper, the add-ons and Save
    <Sheet
      visible
      onClose={dismiss}
      onScrollStart={stepsHint.dismiss}
      front={
        <HintMark id="steps" hint={stepsHint} title={HINTS.steps.title} body={HINTS.steps.body} />
      }
    >
      <View className="flex-row items-center justify-between gap-3">
        <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold" numberOfLines={1}>
          {title}
        </P>
        {/* Still shown on a set that is already a warm-up, so it can be turned off */}
        {(canWarmup || state.warmup) && (
          <WarmupChip on={state.warmup} onPress={() => setState(s => setWarmup(s, !s.warmup))} />
        )}
      </View>
      {/* Up top too: the sheet is often closed from the top without scrolling to the bottom */}
      {onLog && <View className="flex-row justify-end">{logButton("pillSm")}</View>}

      {!!settings?.length && (
        <SettingsStrip settings={settings} values={settingValues} onChange={setSettingValues} />
      )}

      <MixBar state={state} />

      {sides && <SideSwitch groups={state.groups} kind={kind} value={side} onChange={showSide} />}

      {state.groups
        .filter(g => !sides || g.side === side)
        .map((g, gi) => (
          <View key={g.side} className="gap-2">
            {g.blocks.map((b, i) => (
              <View key={b.key} className="gap-2">
                {i === 0 ? (
                  <>
                    <BigBlock
                      block={b}
                      kind={kind}
                      canRemove={g.blocks.length > 1}
                      onStep={dir =>
                        stepBlock(g.side, b.key, cur => stepValue(cur, kind, dir, timeStep))
                      }
                      onStepSeconds={dir =>
                        stepBlock(g.side, b.key, cur => ({
                          seconds: Math.max(0, (cur.seconds ?? 0) + dir) || null,
                        }))
                      }
                      onRemove={() => {
                        if (isTarget(g.side, b.key)) setLoadTarget(null);
                        setState(s => removeBlock(s, g.side, b.key));
                      }}
                    />
                    {kind === "time" && (
                      <View ref={gi === 0 ? stepsRef : undefined} collapsable={false}>
                        <StepChips
                          steps={TIME_STEPS}
                          value={timeStep}
                          label={timeStepLabel}
                          color="#64D2FF"
                          onChange={n => {
                            stepsHint.close();
                            setTimeStep(n);
                            onTimeStep(n);
                          }}
                        />
                      </View>
                    )}
                    {startCard(g)}
                  </>
                ) : (
                  <BlockRow
                    block={b}
                    kind={kind}
                    loadChange={blockLoadChange(state, g.side, b.key)}
                    loadStyle={loadStyle}
                    bandNames={bandNames}
                    canRemove={g.blocks.length > 1}
                    onStep={dir =>
                      stepBlock(g.side, b.key, cur => stepValue(cur, kind, dir, timeStep))
                    }
                    onStepSeconds={dir =>
                      stepBlock(g.side, b.key, cur => ({
                        seconds: Math.max(0, (cur.seconds ?? 0) + dir) || null,
                      }))
                    }
                    onEditLoad={() =>
                      setLoadTarget(isTarget(g.side, b.key) ? null : { side: g.side, key: b.key })
                    }
                    onRemove={() => {
                      if (isTarget(g.side, b.key)) setLoadTarget(null);
                      setState(s => removeBlock(s, g.side, b.key));
                    }}
                  />
                )}
                {isTarget(g.side, b.key) && loadTarget && panel(loadTarget)}
              </View>
            ))}
            {/* A hold has no lowering to slow and no drop: only what fits its kind (addOnTypes) */}
            {addOnTypes(kind).length > 0 && (
              <View className="gap-2">
                <P
                  className="text-[12px] uppercase tracking-wider text-[#8e8e93]"
                  fontFamily="Rubik-Bold"
                >
                  Keep going with
                </P>
                <View className="flex-row gap-2">
                  {addOnTypes(kind).map(type => (
                    <AddTile key={type} type={type} kind={kind} onPress={() => add(g.side, type)} />
                  ))}
                </View>
              </View>
            )}
          </View>
        ))}

      <FeltFields value={felt} onChange={setFelt} />

      {reserve && (
        // As in the long-press sheet: under How it felt, and the picked chip clears it here
        <ReserveChips
          kind={reserve.kind}
          held={reserve.held}
          value={res}
          onPick={setRes}
          clearable
          question={text => <TagHeading>{text}</TagHeading>}
        />
      )}

      {kind === "reps" && (
        <View className="gap-2">
          <TagHeading>How you did it</TagHeading>
          <View className="flex-row flex-wrap gap-2">
            {styleTagsFor(title, style, { onBar }).map(tag => (
              <TagChip
                key={tag}
                small
                label={TAG_LABEL[tag]}
                color={TAG_COLOR[tag]}
                icon={TAG_ICON[tag]}
                selected={tag === "assisted" ? assistSide(style) != null : style.includes(tag)}
                onPress={() => {
                  setPickedStyle(tag);
                  setStyle(s =>
                    tag === "assisted"
                      ? withAssist(s, assistSide(s) ? null : "both")
                      : s.includes(tag)
                        ? s.filter(t => t !== tag)
                        : STYLE_TAGS.filter(t => t === tag || s.includes(t))
                  );
                }}
              />
            ))}
          </View>
          {perSide && assistSide(style) && (
            <AssistSides
              side={assistSide(style)!}
              onPick={side => setStyle(s => withAssist(s, side))}
            />
          )}
          <StyleHint tag={hintedStyle(pickedStyle, style)} />
        </View>
      )}

      <Field label="Note" value={note} onChangeText={setNote} multiline />
      {unseen ? (
        <RealButton
          title={`Next: ${SIDE_LABEL[unseen.side]} side`}
          icon="arrow-right"
          onPress={() => showSide(unseen.side)}
        />
      ) : onLog ? (
        <>
          {logButton()}
          <Pressable
            accessibilityRole="button"
            onPress={save}
            hitSlop={8}
            className="items-center py-2 active:opacity-60"
          >
            <P className="text-[15px] text-[#a1a1a6]">Save set</P>
          </Pressable>
        </>
      ) : (
        <RealButton title="Save set" onPress={save} />
      )}
      {onDelete && (
        <RealButton variant="danger" icon="trash" title="Delete set" onPress={onDelete} />
      )}
    </Sheet>
  );
};
