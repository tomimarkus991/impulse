import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Pressable, View } from "react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, { Easing, FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

// The card's height glides between open and collapsed while its content cross-fades
const CARD_GLIDE = LinearTransition.duration(450).easing(Easing.inOut(Easing.cubic));
import type { ExerciseKind, LoadStyle } from "../../db/types";
import type { SessionExercise } from "../../db/workoutSession";
import { toDraft } from "../../db/workoutSession";
import { formatSet, splitLeadingReps } from "../../workout/formatSet";
import { formatTarget } from "../../workout/formatTarget";
import { parseSetTags, tagLabels } from "../../workout/setTags";
import { confirmDraft } from "../../workout/setBlocks";
import {
  CardRow,
  CardState,
  exerciseRows,
  nextRow,
  summaryLine,
  supersetOrder,
} from "../../workout/sessionFlow";
import type { SetDraft } from "../../workout/types";
import { P } from "../P";
import { Lip } from "../ui/Lip";
import { cardLift, RealButton } from "../ui/RealButton";
import { Confetti } from "./Confetti";

export type CardHandlers = {
  /** ✓ on an unconfirmed row: the ghost, or the target when there is no history */
  onConfirmGhost: (we: SessionExercise, ghost: SetDraft) => void;
  onOpenRow: (we: SessionExercise, row: { setId?: string; draft: SetDraft | null }) => void;
  onAddSet: (we: SessionExercise) => void;
  onMenu: (we: SessionExercise) => void;
  onDeleteSet: (setId: string) => void;
  /** Tap the green ✓ of the latest set: back to unconfirmed, for a set confirmed by mistake */
  onUndoSet: (we: SessionExercise, setId: string) => void;
  /** Hold on a confirmed set: quick tags and a note */
  onNote: (setId: string) => void;
};

const GREEN = "#30D158";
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
          <Ionicons name="checkmark" size={15} color="#0b2e19" />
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
    <Ionicons name="trash-outline" size={20} color="#ff6961" />
    <P className="text-[13px] text-[#ff6961]" fontFamily="Rubik-Medium">
      Delete
    </P>
  </Pressable>
);

const SetRow = ({
  we,
  row,
  ghost,
  tag,
  outlined,
  color,
  bandNames,
  editable,
  h,
}: {
  we: SessionExercise;
  row: CardRow;
  ghost: SetDraft | null;
  tag?: string;
  outlined: boolean;
  color: string;
  bandNames: Map<string, string>;
  editable: boolean;
  h: CardHandlers;
}) => {
  const kind = we.exercise.kind as ExerciseKind;
  const loadStyle = we.exercise.loadStyle as LoadStyle;
  const set = row.confirmed ? we.sets[row.index] : undefined;
  const draft = set ? toDraft(set) : ghost;
  // Without history, show (in grey) the target that ✓ would save
  const shown =
    draft ??
    (editable ? confirmDraft(null, kind, we.exercise.perSide, we.targetMin, we.targetMax) : null);
  const text = shown ? formatSet(shown.segments, kind, loadStyle, bandNames) : "—";
  // A small grey "reps" after the count, so a bare "8" reads as 8 reps
  const reps = kind === "reps" ? splitLeadingReps(text) : null;

  const labels = set ? tagLabels(parseSetTags(set.tags)) : [];
  const note = set?.note ?? null;
  const openNote = set && editable ? () => h.onNote(set.id) : undefined;
  // The exercise's latest set: its ✓ undoes it, and it offers "Tag or note" until it has one
  const latest = !!set && row.index === we.sets.length - 1;

  const body = (
    <View
      className="px-2 rounded-xl bg-[#2c2c2b]"
      style={{ borderWidth: 2, borderColor: outlined ? color : "transparent" }}
    >
      <View className="flex-row items-center gap-3 h-12">
        <View className="items-center w-8">
          {tag ? (
            <View className="items-center justify-center px-1.5 h-6 rounded-md bg-[#3a3a39]">
              <P className="text-[12px]" fontFamily="Rubik-SemiBold">
                {tag}
              </P>
            </View>
          ) : (
            <View className="items-center">
              <P className="text-[#8e8e93] leading-[19px]" fontFamily="Rubik-Medium">
                {row.label}
              </P>
              <P className="text-[11px] leading-[13px] text-[#6b6b6e]">set</P>
            </View>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${tag ?? `Set ${row.label}`}: ${text}, edit`}
          disabled={!editable}
          onPress={() => h.onOpenRow(we, { setId: set?.id, draft })}
          onLongPress={openNote}
          accessibilityHint={openNote ? "Hold to tag the set or add a note" : undefined}
          accessibilityActions={
            openNote ? [{ name: "longpress", label: "Tag or note" }] : undefined
          }
          onAccessibilityAction={e => e.nativeEvent.actionName === "longpress" && openNote?.()}
          className="justify-center flex-1 h-full"
        >
          <P
            className={set ? "text-[17px] text-white" : "text-[17px] text-[#6b6b6e]"}
            numberOfLines={1}
          >
            {tag && set?.warmup ? "W · " : ""}
            {reps ? (
              <>
                {reps.count}
                <P className="text-[13px] text-[#8e8e93]"> reps</P>
                {reps.rest}
              </>
            ) : (
              text
            )}
          </P>
        </Pressable>
        {set && editable && latest ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Undo ${tag ?? `set ${row.label}`}`}
            onPress={() => h.onUndoSet(we, set.id)}
            hitSlop={10}
            className="active:opacity-60"
          >
            <Ionicons name="checkmark-circle" size={24} color={GREEN} />
          </Pressable>
        ) : set ? (
          <Ionicons name="checkmark-circle" size={24} color={GREEN} />
        ) : editable ? (
          // Grey until done: only a confirmed set turns green
          <RealButton
            variant="neutral"
            size="pillSm"
            icon="checkmark"
            accessibilityLabel={`Confirm ${tag ?? `set ${row.label}`}`}
            onPress={() =>
              h.onConfirmGhost(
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
      ) : openNote && latest ? (
        // Holding a set opens the same sheet, but nothing shows that; this chip does
        <View className="flex-row pb-2.5 pl-11 -mt-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a tag or note to this set"
            onPress={openNote}
            hitSlop={6}
          >
            {({ pressed }) => (
              <Lip
                pressed={pressed}
                lip={3}
                sink={2}
                color="#3a3a39"
                lipColor="#1f1f1e"
                radius={9}
                height={30}
                faceClassName="flex-row items-center gap-1.5 px-2.5"
              >
                <Ionicons name="pricetag-outline" size={14} color="#E5E5E7" />
                <P className="text-[13px] text-[#E5E5E7]" fontFamily="Rubik-Medium">
                  Tag or note
                </P>
              </Lip>
            )}
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  if (!set || !editable) return body;
  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={() => <DeleteAction onPress={() => h.onDeleteSet(set.id)} />}
    >
      {body}
    </ReanimatedSwipeable>
  );
};

const MemberHeader = ({
  we,
  tag,
  editable,
  h,
  onCollapse,
}: {
  we: SessionExercise;
  tag?: string;
  editable: boolean;
  h: CardHandlers;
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
      <P className="flex-1 text-[17px]" fontFamily="Rubik-Medium" numberOfLines={2}>
        {we.exercise.name}
        {we.status === "skipped" ? " · skipped" : ""}
      </P>
      {onCollapse && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Collapse"
          onPress={onCollapse}
          hitSlop={10}
          className="items-center justify-center w-8 h-8"
        >
          <Ionicons name="chevron-up" size={18} color="#8e8e93" />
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
          <Ionicons name="ellipsis-horizontal" size={20} color="#E5E5E7" />
        </Pressable>
      )}
    </View>
    <P className="text-sm text-[#a1a1a6]">
      {formatTarget(
        we.exercise.kind as ExerciseKind,
        we.plannedSets,
        we.targetMin,
        we.targetMax,
        we.restSec,
        { kg: we.targetLoadKg, style: we.exercise.loadStyle as LoadStyle }
      )}
    </P>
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
    <Ionicons name="add" size={18} color="#0A84FF" />
    <P className="text-[15px] text-primary">Set</P>
  </Pressable>
);

/**
 * One timeline entry: an exercise, or a superset as one card with its rows in the order performed.
 * A done or skipped card collapses to one line until tapped.
 */
export const ExerciseCard = ({
  members,
  state,
  collapsed,
  celebrate,
  color,
  ghostsByExercise,
  bandNames,
  editable,
  handlers,
  onToggle,
  onCelebrated,
}: {
  members: SessionExercise[];
  state: CardState;
  collapsed: boolean;
  celebrate: boolean;
  color: string;
  /** ghostSets per workout_exercise id */
  ghostsByExercise: Map<string, (SetDraft | null)[]>;
  bandNames: Map<string, string>;
  editable: boolean;
  handlers: CardHandlers;
  onToggle: () => void;
  onCelebrated: () => void;
}) => {
  const group = members.length > 1 ? members[0].supersetGroup : null;
  const tagOf = (we: SessionExercise) =>
    group ? `${group}${members.findIndex(m => m.id === we.id) + 1}` : undefined;
  const ghostsOf = (we: SessionExercise) => ghostsByExercise.get(we.id) ?? [];
  const rowsOf = (we: SessionExercise) => exerciseRows(we.sets, ghostsOf(we).length);
  const ghostFor = (we: SessionExercise, row: CardRow) => {
    if (row.ghostIndex == null) return null;
    const ghosts = ghostsOf(we);
    return ghosts[row.ghostIndex] ?? ghosts.at(-1) ?? null;
  };

  const rowsCache = new Map(members.map(m => [m.id, rowsOf(m)]));

  const order = group
    ? supersetOrder(
        group,
        members.map(m => ({ id: m.id, rows: rowsCache.get(m.id)!.length }))
      )
    : null;
  const next = order ? nextRow(order, members) : null;

  return (
    <View className="flex-row">
      <Gutter state={state} color={color} celebrate={celebrate} onCelebrated={onCelebrated} />
      <Animated.View layout={CARD_GLIDE} className="flex-1 pb-3 pl-1">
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
                    sets: m.sets.map(toDraft),
                  }))
                )}
              </P>
              <Ionicons name="chevron-down" size={18} color="#8e8e93" />
            </Pressable>
          </Animated.View>
        ) : (
          <Animated.View
            key="open"
            entering={FadeIn.duration(300).delay(120)}
            exiting={FadeOut.duration(180)}
            className="gap-3 p-4 rounded-[18px] bg-[#222221]"
            style={cardLift}
          >
            {members.map((we, i) => (
              <MemberHeader
                key={we.id}
                we={we}
                tag={tagOf(we)}
                editable={editable}
                h={handlers}
                onCollapse={state !== "open" && i === 0 ? onToggle : undefined}
              />
            ))}
            <View className="gap-1.5">
              {order
                ? order.map(r => {
                    const we = members.find(m => m.id === r.memberId)!;
                    const row = rowsCache.get(we.id)![r.row];
                    return (
                      <SetRow
                        key={`${r.memberId}-${r.row}`}
                        we={we}
                        row={row}
                        ghost={ghostFor(we, row)}
                        tag={r.tag}
                        outlined={editable && next === r}
                        color={color}
                        bandNames={bandNames}
                        editable={editable && we.status !== "skipped"}
                        h={handlers}
                      />
                    );
                  })
                : rowsCache
                    .get(members[0].id)!
                    .map(row => (
                      <SetRow
                        key={row.index}
                        we={members[0]}
                        row={row}
                        ghost={ghostFor(members[0], row)}
                        outlined={false}
                        color={color}
                        bandNames={bandNames}
                        editable={editable && members[0].status !== "skipped"}
                        h={handlers}
                      />
                    ))}
            </View>
            {editable && (
              <View className="flex-row gap-4">
                {members
                  .filter(m => m.status !== "skipped")
                  .map(m => (
                    <AddSetLink key={m.id} we={m} h={handlers} />
                  ))}
              </View>
            )}
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
};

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
      <Ionicons name="add" size={18} color="#E5E5E7" />
      <P className="text-base" fontFamily="Rubik-Medium">
        Exercise
      </P>
    </Pressable>
  </View>
);
