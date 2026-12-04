import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import type { SelectExercise } from "../../db/types";
import type { SessionExercise } from "../../db/workoutSession";
import { laddersFor } from "../../workout/progressions";
import { ProgressionLadder } from "../exercises/ProgressionLadder";
import { P } from "../P";
import { formatClock } from "../../workout/formatClock";
import { joinRest, splitRest } from "../../workout/restInput";
import { loadsFor } from "../../workout/setLoads";
import { Field, toNumber } from "../ui/Field";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

type Mode = "menu" | "skip" | "note" | "remove" | "step" | "kg" | "rest" | "move";

const Item = ({
  icon,
  label,
  description,
  destructive,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  /** What the item does, in a grey line under it, so nothing is a mystery button */
  description: string;
  destructive?: boolean;
  onPress: () => void;
}) => {
  const [pressed, setPressed] = useState(false);
  const color = destructive ? "#ff6961" : "#E5E5E7";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      <View
        className="flex-row items-center gap-3 px-4 py-3 rounded-[14px]"
        style={{ backgroundColor: pressed ? "#3a3a39" : "#2c2c2b" }}
      >
        <Ionicons name={icon} size={20} color={color} />
        <View className="flex-1">
          <P className="text-base" fontFamily="Rubik-Medium" style={{ color }}>
            {label}
          </P>
          <P className="text-[13px] leading-[17px] text-[#8e8e93] mt-0.5">{description}</P>
        </View>
      </View>
    </Pressable>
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
    <Ionicons name={icon} size={20} color="#fff" />
  </Pressable>
);

/**
 * A card's ••• actions in one sheet: Move, Change step (on a progression), Change kg, Change rest,
 * Skip (optional reason), Edit note, Remove from workout.
 * The follow-up steps stay in the same sheet, so no second modal or alert opens over a closing one.
 */
export const ExerciseMenuSheet = ({
  we,
  exercises,
  onChangeStep,
  onSkip,
  onLoad,
  rest,
  onRest,
  order,
  onMove,
  superset,
  joinName,
  onSuperset,
  onNote,
  onRemove,
  onClose,
}: {
  we: SessionExercise;
  /** Every exercise, to find the steps of its progression */
  exercises: SelectExercise[];
  onChangeStep: (exercise: SelectExercise) => void;
  onSkip: (reason: string) => void;
  /** Sets one kg for the sets not logged yet */
  onLoad: (kg: number | null) => void;
  /**
   * The rest it uses now (a superset's sits on its last member), and whether the routine has
   * the exercise, to offer saving it there too. Null for warm-ups, which don't rest.
   */
  rest: { restSec: number | null; superset: boolean; inRoutine: boolean } | null;
  onRest: (restSec: number | null, alsoRoutine: boolean) => void;
  /** This workout's cards in the exercise's section, in order, for Move */
  order: { ids: string[]; name: string }[];
  /** Moves its card one place; the sheet stays open for the next tap */
  onMove: (direction: -1 | 1) => void;
  /** Its superset's letter and size; null when it is on its own */
  superset: { letter: string; size: number } | null;
  /** On its own: the exercise (or superset) on the card above, to join; null at the top */
  joinName: string | null;
  /** Changes this workout's supersets: take it out, split its superset, or join the card above */
  onSuperset: (action: "takeOut" | "split" | "join") => void;
  onNote: (note: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) => {
  const [mode, setMode] = useState<Mode>("menu");
  const [text, setText] = useState("");
  const [restFields, setRestFields] = useState({ min: "", sec: "" });
  const name = we.exercise.name;
  const addedKg = we.exercise.loadStyle === "bodyweight";
  const current = exercises.find(e => e.id === we.exerciseId);
  const ladders = useMemo(
    () => (current ? laddersFor(current, exercises) : []),
    [current, exercises]
  );

  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold" numberOfLines={2}>
        {mode === "skip"
          ? `Skip ${name}`
          : mode === "remove"
            ? `Remove ${name}?`
            : mode === "step"
              ? "Change step"
              : mode === "kg"
                ? `${addedKg ? "Added kg" : "Kg"} for ${name}`
                : mode === "rest"
                  ? `Rest for ${name}`
                  : mode === "move"
                    ? "Move in this workout"
                    : name}
      </P>
      {mode === "menu" && (
        <View className="gap-2">
          {order.length > 1 && (
            <Item
              icon="swap-vertical-outline"
              label="Move"
              description="Do it earlier or later in this workout"
              onPress={() => setMode("move")}
            />
          )}
          {superset && (
            <Item
              icon="exit-outline"
              label="Take out of superset"
              description={`Do it on its own, right after superset ${superset.letter}`}
              onPress={() => onSuperset("takeOut")}
            />
          )}
          {superset && superset.size > 2 && (
            <Item
              icon="cut-outline"
              label={`Split superset ${superset.letter}`}
              description={`All ${superset.size} become separate exercises`}
              onPress={() => onSuperset("split")}
            />
          )}
          {joinName && (
            <Item
              icon="link-outline"
              label={`Superset with ${joinName}`}
              description="Joins the exercise above, for this workout"
              onPress={() => onSuperset("join")}
            />
          )}
          {ladders.length > 0 && (
            <Item
              icon="trending-up-outline"
              label="Change step"
              description="Swap to an easier or harder version, for this workout"
              onPress={() => setMode("step")}
            />
          )}
          {we.status !== "skipped" && (
            <Item
              icon="barbell-outline"
              label="Change kg"
              description="One kg for the sets you haven't logged yet"
              onPress={() => {
                const kg = loadsFor(we.targetLoadKg, we.targetSetLoadsKg, we.sets.length + 1).at(
                  -1
                );
                setText(kg?.toString() ?? "");
                setMode("kg");
              }}
            />
          )}
          {we.status !== "skipped" && rest && (
            <Item
              icon="hourglass-outline"
              label="Change rest"
              description={
                rest.restSec
                  ? `Now ${formatClock(rest.restSec * 1000)} after each set; shorten or lengthen it`
                  : "No rest timer yet; set one for the sets to come"
              }
              onPress={() => {
                setRestFields(splitRest(rest.restSec));
                setMode("rest");
              }}
            />
          )}
          {we.status !== "skipped" && (
            <Item
              icon="play-skip-forward-outline"
              label="Skip"
              description="Not doing it today, with a reason if you like"
              onPress={() => {
                setText("");
                setMode("skip");
              }}
            />
          )}
          <Item
            icon="create-outline"
            label="Edit note"
            description="Shows on its card, and again the next time you do it"
            onPress={() => {
              setText(we.note ?? "");
              setMode("note");
            }}
          />
          <Item
            icon="trash-outline"
            label="Remove from workout"
            description="Takes it and its logged sets out of this workout; the routine keeps it"
            destructive
            onPress={() => (we.sets.length ? setMode("remove") : onRemove())}
          />
        </View>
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
            onPress={() => (mode === "skip" ? onSkip(text) : onNote(text))}
          />
        </>
      )}
      {mode === "kg" && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            {we.sets.length
              ? `For the sets you haven't logged yet. The ${we.sets.length} logged ${we.sets.length === 1 ? "set keeps its" : "sets keep their"} kg, and the routine stays as it is.`
              : "For every set in this workout. The routine stays as it is."}
          </P>
          <Field
            label={addedKg ? "Added kg" : "Kg"}
            keyboardType="decimal-pad"
            placeholder="none"
            value={text}
            onChangeText={setText}
            autoFocus
          />
          <RealButton title="Save" onPress={() => onLoad(toNumber(text) || null)} />
        </>
      )}
      {mode === "rest" && rest && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            {rest.superset
              ? "Rest after the group's last exercise, from your next ✓. Leave both empty for no timer."
              : "Rest after each set, from your next ✓. Leave both empty for no timer."}
          </P>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Field
                label="Min"
                keyboardType="number-pad"
                value={restFields.min}
                onChangeText={min => setRestFields(r => ({ ...r, min }))}
                autoFocus
              />
            </View>
            <View className="flex-1">
              <Field
                label="Sec"
                keyboardType="number-pad"
                maxLength={2}
                placeholder="0–59"
                value={restFields.sec}
                onChangeText={sec => setRestFields(r => ({ ...r, sec }))}
              />
            </View>
          </View>
          <RealButton
            title="Save for this workout"
            onPress={() => onRest(joinRest(restFields.min, restFields.sec), false)}
          />
          {rest.inRoutine && (
            <RealButton
              variant="outline"
              title="Save to the routine too"
              onPress={() => onRest(joinRest(restFields.min, restFields.sec), true)}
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
          <RealButton title="Done" onPress={onClose} />
        </>
      )}
      {mode === "step" && ladders.length > 0 && (
        <>
          <P className="text-[15px] text-[#a1a1a6]">
            {we.sets.length
              ? `Easier or harder, for this workout. Its ${we.sets.length} confirmed ${we.sets.length === 1 ? "set moves" : "sets move"} to the step you pick.`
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
                onPick={e => (e.id === we.exerciseId ? onClose() : onChangeStep(e))}
              />
            </View>
          ))}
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
