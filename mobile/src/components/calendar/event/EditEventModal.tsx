import FontAwesome from "@expo/vector-icons/FontAwesome";
import { format, isToday } from "date-fns";
import { eq } from "drizzle-orm";
import { router } from "expo-router";
import React, { ReactNode, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { db } from "../../../../app/_layout";
import { loadExercises } from "../../../db/exercises";
import { deleteEvent } from "../../../db/events";
import { eventsTable } from "../../../db/schema";
import { loadTemplate } from "../../../db/templates";
import {
  ExerciseKind,
  SelectEvent,
  SelectExercise,
  SelectTemplateItem,
  SelectWorkout,
} from "../../../db/types";
import {
  cancelTraining,
  getWorkoutForEvent,
  hasTemplate,
  startWorkout,
} from "../../../db/workoutSession";
import { formatTarget } from "../../../workout/formatTarget";
import { resolveEventPreset } from "../../../workout/planWorkout";
import { sortLayout } from "../../../workout/templateLayout";
import { Field } from "../../ui/Field";
import { Sheet } from "../../ui/Sheet";
import { StartWorkoutSheet } from "../../workout/StartWorkoutSheet";
import { ensureNoActiveWorkout } from "../../workout/useStartWorkout";
import { useModal } from "../../../hooks/ModalContext";
import { P } from "../../P";
import { HeroBackdrop } from "../../presets/PresetHero";
import { RealButton } from "../../ui/RealButton";
import { ColorPicker } from "../ColorPicker";
import { useEvent } from "../../../hooks/EventContext";
import { onDataChanged } from "../../../data/onDataChanged";

// The sheet previews the first few exercises; the rest are counted
const PREVIEW_COUNT = 4;

/** A raised square action under the header (Lock, Colour, Delete). */
const ActionChip = ({
  label,
  icon,
  onPress,
  active = false,
  danger = false,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
  active?: boolean;
  danger?: boolean;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ selected: active }}
    onPress={onPress}
    className="items-center flex-1 gap-1.5 py-3 rounded-[16px]"
    style={({ pressed }) => ({
      backgroundColor: active ? "#3a3a39" : "#2c2c2b",
      borderBottomWidth: pressed ? 2 : 4,
      borderBottomColor: "#121212",
      transform: [{ translateY: pressed ? 2 : 0 }],
      shadowColor: "#000",
      shadowOpacity: 0.4,
      shadowRadius: 5,
      shadowOffset: { width: 0, height: 3 },
      elevation: pressed ? 1 : 4,
    })}
  >
    {icon}
    <P
      className="text-[13px]"
      fontFamily="Rubik-Medium"
      style={{ color: danger ? "#ff6b6b" : "#E5E5E7" }}
    >
      {label}
    </P>
  </Pressable>
);

interface Props {
  selectedEvent: SelectEvent | null;
}

export const EditEventModal = ({ selectedEvent }: Props) => {
  const { isEditEventModalVisible, setIsEditEventModalVisible, setIsColorPickerModalVisible } =
    useModal();
  const { events, setEvents, presets, workoutStatus, reloadWorkoutStatus } = useEvent();
  const [workout, setWorkout] = useState<SelectWorkout | null>(null);
  const [canStart, setCanStart] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelNote, setCancelNote] = useState("");
  const [items, setItems] = useState<SelectTemplateItem[]>([]);
  const [exercises, setExercises] = useState<SelectExercise[]>([]);

  const preset = selectedEvent ? resolveEventPreset(selectedEvent, presets) : null;

  useEffect(() => {
    if (!selectedEvent || !isEditEventModalVisible) return;
    setWorkout(null);
    setCanStart(false);
    setCancelling(false);
    getWorkoutForEvent(selectedEvent.id).then(setWorkout);
    setItems([]);
    if (preset) {
      hasTemplate(preset.id).then(setCanStart);
      // What the workout will hold, for the preview list
      Promise.all([loadTemplate(preset.id), loadExercises()]).then(([t, e]) => {
        setItems(sortLayout(t));
        setExercises(e);
      });
    } else setCanStart(false);
  }, [selectedEvent?.id, isEditEventModalVisible, workoutStatus]);

  if (!selectedEvent) {
    return <></>;
  }

  const { start, id } = selectedEvent;
  const dayKey = format(start, "dd-MM-yyyy");
  // selectedEvent is a snapshot from when it was tapped, so read lock/colour from the live map
  const event = events.get(dayKey)?.find(e => e.id === id) ?? selectedEvent;

  const updateEvent = (changes: Partial<SelectEvent>) => {
    setEvents(prev => {
      const next = new Map(prev);
      next.set(
        dayKey,
        (prev.get(dayKey) ?? []).map(e => (e.id === id ? { ...e, ...changes } : e))
      );
      return next;
    });
  };

  const closeModal = () => {
    setIsEditEventModalVisible(false);
  };

  const dateLabel = `${isToday(start) ? "Today · " : ""}${format(start, "EEE d MMM")}`;
  const subtitle = items.length
    ? `${items.length} ${items.length === 1 ? "exercise" : "exercises"}`
    : "No exercises";
  const byId = new Map(exercises.map(e => [e.id, e]));
  // Yellow is too light for white text, as on the calendar pill
  const onColor = event.color === "#eab308" ? "#121212" : "#FFFFFF";

  return (
    <Sheet visible={isEditEventModalVisible} onClose={closeModal}>
      {/* Header in the event's colour with the preset page's drifting bubbles */}
      <View
        className="overflow-hidden rounded-[22px] px-5 pt-4 pb-5"
        style={{
          backgroundColor: event.color,
          borderBottomWidth: 5,
          borderBottomColor: "rgba(0,0,0,0.35)",
        }}
      >
        <HeroBackdrop />
        <P
          className="text-[13px]"
          fontFamily="Rubik-Medium"
          style={{ color: onColor, opacity: 0.8 }}
        >
          {dateLabel}
        </P>
        <P
          className="mt-0.5 text-[34px] leading-[40px]"
          style={{ color: onColor }}
          fontFamily="Rubik-ExtraBold"
          numberOfLines={2}
          accessibilityRole="header"
        >
          {event.title}
        </P>
        <P
          className="text-[14px]"
          fontFamily="Rubik-Medium"
          style={{ color: onColor, opacity: 0.8 }}
        >
          {subtitle}
        </P>
      </View>

      {items.length > 0 && (
        <View>
          {items.slice(0, PREVIEW_COUNT).map(item => {
            const exercise = byId.get(item.exerciseId);
            return (
              <View
                key={item.id}
                className="flex-row items-center gap-2.5 py-2.5 border-b border-[#2c2c2b]"
              >
                <View className="rounded-full size-2" style={{ backgroundColor: event.color }} />
                <P className="flex-1 text-[15px]" numberOfLines={1}>
                  {exercise?.name ?? "Unknown exercise"}
                </P>
                <P className="text-[13px] text-[#8e8e93]">
                  {formatTarget(
                    (exercise?.kind ?? "reps") as ExerciseKind,
                    item.sets,
                    item.targetMin,
                    item.targetMax,
                    null
                  )}
                </P>
              </View>
            );
          })}
          {items.length > PREVIEW_COUNT && (
            <P className="pt-2 text-[13px] text-[#8e8e93]">+ {items.length - PREVIEW_COUNT} more</P>
          )}
        </View>
      )}

      <View className="flex-row gap-2">
        <ActionChip
          label={event.locked ? "Locked" : "Lock"}
          active={!!event.locked}
          icon={<FontAwesome name={event.locked ? "lock" : "unlock-alt"} size={20} color="#fff" />}
          onPress={async () => {
            const locked = !event.locked;
            await db.update(eventsTable).set({ locked }).where(eq(eventsTable.id, id));
            updateEvent({ locked });
            onDataChanged();
          }}
        />
        <ActionChip
          label="Colour"
          icon={<View className="rounded-full size-5" style={{ backgroundColor: event.color }} />}
          onPress={() => setIsColorPickerModalVisible(true)}
        />
        <ActionChip
          label="Delete"
          danger
          icon={<FontAwesome name="trash" size={20} color="#ff6b6b" />}
          onPress={async () => {
            deleteEvent(id);
            setEvents(prev => {
              const next = new Map(prev);
              next.set(
                dayKey,
                (prev.get(dayKey) ?? []).filter(e => e.id !== id)
              );
              return next;
            });
            onDataChanged();
            closeModal();
          }}
        />
      </View>
      <ColorPicker
        onPick={async color => {
          await db.update(eventsTable).set({ color }).where(eq(eventsTable.id, id));
          updateEvent({ color });
          onDataChanged();
        }}
      />
      <View className="gap-2.5">
        {!workout && canStart && (
          <RealButton
            title="Start workout"
            onPress={async () =>
              (await ensureNoActiveWorkout(reloadWorkoutStatus, closeModal)) && setStarting(true)
            }
          />
        )}
        {workout?.status === "active" && (
          <RealButton
            title="Resume"
            onPress={() => {
              closeModal();
              router.push(`/workout/${workout.id}`);
            }}
          />
        )}
        {workout?.status === "finished" && (
          <RealButton
            variant="neutral"
            title="View workout"
            onPress={() => {
              closeModal();
              router.push(`/workout/${workout.id}`);
            }}
          />
        )}
        {workout?.status === "cancelled" && (
          <P className="text-center text-[#a1a1a6]">
            Didn't train{workout.note ? `: ${workout.note}` : ""}
          </P>
        )}
        {!workout &&
          (cancelling ? (
            <View className="gap-2">
              <Field
                label="Why? (optional)"
                value={cancelNote}
                onChangeText={setCancelNote}
                placeholder="e.g. sick"
                autoFocus
              />
              <RealButton
                variant="danger"
                title="Save as not trained"
                onPress={async () => {
                  await cancelTraining(event, preset?.id ?? null, cancelNote);
                  setCancelling(false);
                  setCancelNote("");
                  reloadWorkoutStatus();
                }}
              />
            </View>
          ) : (
            <Pressable
              onPress={() => setCancelling(true)}
              className="items-center justify-center h-11"
            >
              <P className="text-base text-[#a1a1a6]">Didn't train</P>
            </Pressable>
          ))}
      </View>
      {preset && (
        <StartWorkoutSheet
          presetId={preset.id}
          title={preset.title}
          visible={starting}
          onClose={() => setStarting(false)}
          onStart={values => {
            if (workout) return; // double tap: the first start already created it
            const id = startWorkout({ eventId: event.id, presetId: preset.id, ...values });
            setWorkout({ id } as SelectWorkout);
            setStarting(false);
            closeModal();
            reloadWorkoutStatus();
            router.push(`/workout/${id}`);
          }}
        />
      )}
    </Sheet>
  );
};
