import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { ExerciseKind, LoadStyle, SelectEquipment, Side } from "../../db/types";
import { formatLoad } from "../../workout/formatSet";
import { formatSeconds } from "../../workout/formatTarget";
import {
  addBlock,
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
import type { SetDraft } from "../../workout/types";
import { P } from "../P";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { RollingNumber } from "../ui/RollingNumber";
import { Sheet } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";
import { stepLoad } from "../../workout/loadCard";
import { LoadCard } from "./LoadCard";
import { LoadPanel } from "./LoadPanel";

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

type BlockPatch = Partial<Pick<Block, "reps" | "seconds">>;

/** Which load the inline panel edits: a side's starting load, or one block's own load (a drop). */
type LoadTarget = { type: "start"; side: Side } | { type: "block"; side: Side; key: number };

const valueText = (b: Block, kind: ExerciseKind) =>
  kind === "reps"
    ? `${b.reps ?? 0}`
    : kind === "time"
      ? formatSeconds(b.seconds ?? 0)
      : `${Math.round((b.seconds ?? 0) / 60)} min`;

/** The reps/seconds step of a block's main stepper. */
const stepValue = (b: Block, kind: ExerciseKind, dir: 1 | -1): BlockPatch =>
  kind === "reps"
    ? { reps: Math.max(0, (b.reps ?? 0) + dir) }
    : { seconds: Math.max(0, (b.seconds ?? 0) + dir * (kind === "time" ? 5 : 60)) };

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
                <Ionicons name="close" size={16} color="#8e8e93" />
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
          <Ionicons name="close" size={18} color="#8e8e93" />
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
            <Ionicons
              name={type === "negative" ? "arrow-down" : "trending-down"}
              size={15}
              color="#111"
            />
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
      <Ionicons name="flame" size={14} color={on ? "#1a1a19" : "#8e8e93"} />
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
  targetMin,
  targetMax,
  initial,
  bands,
  bandNames,
  onSave,
  onClose,
  onAddBands,
  canWarmup = true,
  onTagOrNote,
}: {
  title: string;
  kind: ExerciseKind;
  perSide: boolean;
  loadStyle: LoadStyle;
  targetMin: number | null;
  targetMax: number | null;
  /** The ghost or the confirmed set being edited; null starts from the target. */
  initial: SetDraft | null;
  bands: SelectEquipment[];
  bandNames: Map<string, string>;
  onSave: (draft: SetDraft) => void;
  onClose: () => void;
  onAddBands: () => void;
  /** Warm-ups come first: false once a work set comes before this one */
  canWarmup?: boolean;
  /** A confirmed set only: saves what's here, then opens its tag and note sheet */
  onTagOrNote?: (draft: SetDraft) => void;
}) => {
  // The screen mounts a fresh editor per edit, so the initial state is read once here
  const [state, setState] = useState<BlockSet>(() =>
    editorInitial(initial, kind, perSide, targetMin, targetMax)
  );
  const [loadTarget, setLoadTarget] = useState<LoadTarget | null>(null);

  const targetLoad = (t: LoadTarget): Load => {
    const start = groupStart(state, t.side);
    if (t.type === "start") return start;
    const group = state.groups.find(g => g.side === t.side)!;
    const i = group.blocks.findIndex(b => b.key === t.key);
    return resolvedLoads(start, group.blocks)[i] ?? start;
  };
  const changeLoad = (t: LoadTarget, load: Load) =>
    setState(s =>
      t.type === "start" ? setStartLoad(s, t.side, load) : setBlockLoad(s, t.side, t.key, load)
    );

  // Reads the block from the latest state, so a held stepper keeps counting
  const stepBlock = (side: Side, key: number, patch: (b: Block) => BlockPatch) =>
    setState(s => {
      const current = s.groups.find(g => g.side === side)?.blocks.find(b => b.key === key);
      return current ? updateBlock(s, side, key, patch(current)) : s;
    });

  const add = (side: Side, type: BlockType) => {
    const { state: next, key } = addBlock(state, side, type, kind);
    setState(next);
    if (type === "drop") setLoadTarget({ type: "block", side, key });
  };

  const panel = (t: LoadTarget) => (
    <LoadPanel
      key={t.type === "start" ? `start-${t.side}` : `${t.side}-${t.key}`}
      title={t.type === "start" ? "Load" : "Drop to"}
      value={targetLoad(t)}
      loadStyle={loadStyle}
      bands={bands}
      onChange={load => changeLoad(t, load)}
      onDone={() => setLoadTarget(null)}
      onAddBands={onAddBands}
      showBands={t.type !== "start"}
    />
  );
  const isTarget = (side: Side, key: number) =>
    loadTarget?.type === "block" && loadTarget.side === side && loadTarget.key === key;
  const isStartTarget = (side: Side) => loadTarget?.type === "start" && loadTarget.side === side;

  /** A side's starting load: the weight card under its big reps. */
  const startCard = (g: SideGroup) => (
    <LoadCard
      value={g.start}
      loadStyle={loadStyle}
      bands={bands}
      editing={isStartTarget(g.side)}
      // Reads the latest start, so a held stepper keeps counting
      onStep={dir => setState(s => setStartLoad(s, g.side, stepLoad(groupStart(s, g.side), dir)))}
      onChange={load => setState(s => setStartLoad(s, g.side, load))}
      onEdit={() => setLoadTarget(isStartTarget(g.side) ? null : { type: "start", side: g.side })}
      onAddBands={onAddBands}
    />
  );
  const startPanel = (g: SideGroup) => isStartTarget(g.side) && loadTarget && panel(loadTarget);

  return (
    // As tall as what's in it: a plain set is one big stepper, the add-ons and Save
    <Sheet visible onClose={onClose}>
      <View className="flex-row items-center justify-between gap-3">
        <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold" numberOfLines={1}>
          {title}
        </P>
        {/* Still shown on a set that is already a warm-up, so it can be turned off */}
        {(canWarmup || state.warmup) && (
          <WarmupChip on={state.warmup} onPress={() => setState(s => setWarmup(s, !s.warmup))} />
        )}
      </View>

      <MixBar state={state} />

      {state.groups.map(g => (
        <View key={g.side} className="gap-2">
          {g.side !== "both" && (
            <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">
              {SIDE_LABEL[g.side]}
            </P>
          )}
          {g.blocks.map((b, i) => (
            <View key={b.key} className="gap-2">
              {i === 0 ? (
                <>
                  <BigBlock
                    block={b}
                    kind={kind}
                    canRemove={g.blocks.length > 1}
                    onStep={dir => stepBlock(g.side, b.key, cur => stepValue(cur, kind, dir))}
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
                  {startCard(g)}
                  {startPanel(g)}
                </>
              ) : (
                <BlockRow
                  block={b}
                  kind={kind}
                  loadChange={blockLoadChange(state, g.side, b.key)}
                  loadStyle={loadStyle}
                  bandNames={bandNames}
                  canRemove={g.blocks.length > 1}
                  onStep={dir => stepBlock(g.side, b.key, cur => stepValue(cur, kind, dir))}
                  onStepSeconds={dir =>
                    stepBlock(g.side, b.key, cur => ({
                      seconds: Math.max(0, (cur.seconds ?? 0) + dir) || null,
                    }))
                  }
                  onEditLoad={() =>
                    setLoadTarget(
                      isTarget(g.side, b.key) ? null : { type: "block", side: g.side, key: b.key }
                    )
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
          <View className="gap-2">
            <P
              className="text-[12px] uppercase tracking-wider text-[#8e8e93]"
              fontFamily="Rubik-Bold"
            >
              Keep going with
            </P>
            <View className="flex-row gap-2">
              <AddTile type="partial" kind={kind} onPress={() => add(g.side, "partial")} />
              <AddTile type="negative" kind={kind} onPress={() => add(g.side, "negative")} />
              <AddTile type="drop" kind={kind} onPress={() => add(g.side, "drop")} />
            </View>
          </View>
        </View>
      ))}

      {onTagOrNote && (
        <RealButton
          variant="neutral"
          icon="pricetag-outline"
          title="Tag or note"
          onPress={() => onTagOrNote(toDraft(state))}
        />
      )}
      <RealButton title="Save set" onPress={() => onSave(toDraft(state))} />
    </Sheet>
  );
};
