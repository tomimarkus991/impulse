import Ionicons from "@expo/vector-icons/Ionicons";
import clsx from "clsx";
import React from "react";
import { Pressable, View } from "react-native";
import type { ExerciseKind, LoadStyle } from "../../db/types";
import type { SessionExercise } from "../../db/workoutSession";
import { toDraft } from "../../db/workoutSession";
import { formatSet } from "../../workout/formatSet";
import { formatTarget } from "../../workout/formatTarget";
import { ghostSets } from "../../workout/ghostValues";
import type { SetDraft } from "../../workout/types";
import { P } from "../P";
import { cardLift } from "../ui/RealButton";

export type CardHandlers = {
  onConfirmGhost: (we: SessionExercise, ghost: SetDraft) => void;
  onOpenRow: (we: SessionExercise, row: { setId?: string; draft: SetDraft | null }) => void;
  onAddSet: (we: SessionExercise) => void;
  onMenu: (we: SessionExercise) => void;
};

const Rows = ({
  we,
  last,
  bandNames,
  editable,
  h,
}: {
  we: SessionExercise;
  last: SetDraft[];
  bandNames: Map<string, string>;
  editable: boolean;
  h: CardHandlers;
}) => {
  const kind = we.exercise.kind as ExerciseKind;
  const loadStyle = we.exercise.loadStyle as LoadStyle;
  const ghosts = ghostSets(last, we.plannedSets);
  const rows = Math.max(ghosts.length, we.sets.length);

  return (
    <View className="gap-1.5">
      {Array.from({ length: rows }, (_, i) => {
        const done = we.sets[i];
        const ghost = ghosts[i] ?? null;
        const draft = done ? toDraft(done) : ghost;
        const text = draft ? formatSet(draft.segments, kind, loadStyle, bandNames) : "—";
        return (
          <View key={i} className="flex-row items-center gap-3 h-11">
            <P className="w-6 text-[#8e8e93]">{done?.warmup ? "W" : i + 1}</P>
            <Pressable
              disabled={!editable}
              onPress={() => h.onOpenRow(we, { setId: done?.id, draft })}
              className="justify-center flex-1 h-full"
            >
              <P className={clsx("text-[17px]", done ? "text-white" : "text-[#6b6b6e]")}>{text}</P>
            </Pressable>
            {!done && editable && (
              <Pressable
                accessibilityLabel={`Confirm set ${i + 1}`}
                disabled={!ghost}
                onPress={() => ghost && h.onConfirmGhost(we, ghost)}
                className="items-center justify-center rounded-full size-10"
                style={{ backgroundColor: ghost ? "#14532d" : "#2c2c2b" }}
              >
                <Ionicons name="checkmark" size={22} color={ghost ? "#fff" : "#555"} />
              </Pressable>
            )}
            {done && <Ionicons name="checkmark-circle" size={22} color="#22c55e" />}
          </View>
        );
      })}
    </View>
  );
};

export const ExerciseCard = ({
  members,
  lastByExercise,
  bandNames,
  highlightedId,
  editable,
  handlers,
}: {
  members: SessionExercise[];
  lastByExercise: Map<string, SetDraft[]>;
  bandNames: Map<string, string>;
  highlightedId: string | null;
  editable: boolean;
  handlers: CardHandlers;
}) => (
  <View className="gap-4 p-4 rounded-[18px] bg-[#2c2c2b]" style={cardLift}>
    {members.map(we => (
      <View
        key={we.id}
        className={clsx("gap-2", highlightedId === we.id && "border-l-4 border-primary pl-3")}
        style={{ opacity: we.status === "skipped" ? 0.45 : 1 }}
      >
        <View className="flex-row items-center gap-2">
          {we.supersetGroup && (
            <View className="items-center justify-center rounded-md size-6 bg-[#3a3a39]">
              <P className="text-[13px]" fontFamily="Rubik-SemiBold">
                {we.supersetGroup}
              </P>
            </View>
          )}
          <View className="flex-1">
            <P className="text-[17px]" fontFamily="Rubik-Medium">
              {we.exercise.name}
              {we.status === "skipped" ? " (skipped)" : ""}
            </P>
            <P className="text-sm text-[#a1a1a6]">
              {formatTarget(
                we.exercise.kind as ExerciseKind,
                we.plannedSets,
                we.targetMin,
                we.targetMax,
                we.restSec
              )}
            </P>
          </View>
          {editable && (
            <Pressable
              accessibilityLabel={`${we.exercise.name} actions`}
              onPress={() => handlers.onMenu(we)}
              hitSlop={8}
            >
              <Ionicons name="ellipsis-horizontal" size={22} color="#E5E5E7" />
            </Pressable>
          )}
        </View>
        {we.note && <P className="text-sm text-[#eab308]">{we.note}</P>}
        <Rows
          we={we}
          last={lastByExercise.get(we.id) ?? []}
          bandNames={bandNames}
          editable={editable}
          h={handlers}
        />
        {editable && (
          <Pressable
            onPress={() => handlers.onAddSet(we)}
            className="flex-row items-center gap-1.5 h-9"
          >
            <Ionicons name="add" size={18} color="#0A84FF" />
            <P className="text-[15px] text-primary">Set</P>
          </Pressable>
        )}
      </View>
    ))}
  </View>
);
