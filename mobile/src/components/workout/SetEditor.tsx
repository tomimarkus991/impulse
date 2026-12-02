import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { ExerciseKind, LoadStyle, SelectEquipment, Side } from "../../db/types";
import { formatLoad } from "../../workout/formatSet";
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
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";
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
      ? `${b.seconds ?? 0} s`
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
        <P className="text-xl min-w-[56px] text-center" fontFamily="Rubik-SemiBold">
          {valueText(block, kind)}
        </P>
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
      {perRep && (
        <View className="flex-row items-center justify-end gap-2 pr-9">
          <P className="text-[13px] text-[#a1a1a6]">seconds per rep</P>
          <StepButton
            icon="remove"
            label="Fewer seconds"
            size={30}
            onStep={() => onStepSeconds(-1)}
          />
          <P className="text-base min-w-[44px] text-center" fontFamily="Rubik-Medium">
            {block.seconds ? `${block.seconds} s` : "—"}
          </P>
          <StepButton icon="add" label="More seconds" size={30} onStep={() => onStepSeconds(1)} />
        </View>
      )}
    </View>
  );
};

const AddChip = ({ type, onPress }: { type: BlockType; onPress: () => void }) => {
  const [pressed, setPressed] = useState(false);
  const label = type === "drop" ? "Drop" : BLOCK_LABEL[type];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add ${label.toLowerCase()} block`}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      <View
        className="flex-row items-center gap-1 px-3 h-8 rounded-[10px] bg-[#2c2c2b]"
        style={{
          borderBottomWidth: pressed ? 1 : 3,
          borderBottomColor: "#1a1a19",
          transform: [{ translateY: pressed ? 2 : 0 }],
        }}
      >
        <View className="rounded-full size-2" style={{ backgroundColor: BLOCK_COLOR[type] }} />
        <P className="text-[13px]" fontFamily="Rubik-Medium">
          + {label}
        </P>
      </View>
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
    />
  );
  const isTarget = (side: Side, key: number) =>
    loadTarget?.type === "block" && loadTarget.side === side && loadTarget.key === key;
  const isStartTarget = (side: Side) => loadTarget?.type === "start" && loadTarget.side === side;

  /** A side's starting load line: `+10 kg · Medium band ✎`. */
  const startLine = (g: SideGroup) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={g.side === "both" ? "Edit load" : `Edit ${g.side} load`}
      onPress={() => setLoadTarget(isStartTarget(g.side) ? null : { type: "start", side: g.side })}
      hitSlop={6}
      className="self-start"
    >
      <P className="text-[15px] text-[#c7c7cc]">{formatLoad(g.start, loadStyle, bandNames)} ✎</P>
    </Pressable>
  );
  const startPanel = (g: SideGroup) => isStartTarget(g.side) && loadTarget && panel(loadTarget);
  // A single group keeps its load line under the title; per-side groups get one each
  const single = state.groups.length === 1 ? state.groups[0] : null;

  return (
    <Sheet visible onClose={onClose} tall>
      <View className="gap-1">
        <View className="flex-row items-center justify-between gap-3">
          <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold" numberOfLines={1}>
            {title}
          </P>
          <WarmupChip on={state.warmup} onPress={() => setState(s => setWarmup(s, !s.warmup))} />
        </View>
        {single && startLine(single)}
      </View>
      {single && startPanel(single)}

      <MixBar state={state} />

      {state.groups.map(g => (
        <View key={g.side} className="gap-2">
          {g.side !== "both" && (
            <View className="gap-1">
              <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">
                {SIDE_LABEL[g.side]}
              </P>
              {startLine(g)}
            </View>
          )}
          {g.side !== "both" && startPanel(g)}
          {g.blocks.map(b => (
            <View key={b.key} className="gap-2">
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
              {isTarget(g.side, b.key) && loadTarget && panel(loadTarget)}
            </View>
          ))}
          <View className="flex-row flex-wrap gap-2">
            <AddChip type="partial" onPress={() => add(g.side, "partial")} />
            <AddChip type="negative" onPress={() => add(g.side, "negative")} />
            <AddChip type="drop" onPress={() => add(g.side, "drop")} />
          </View>
        </View>
      ))}

      <RealButton title="Save set" onPress={() => onSave(toDraft(state))} />
    </Sheet>
  );
};
