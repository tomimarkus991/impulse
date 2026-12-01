import FontAwesome from "@expo/vector-icons/FontAwesome";
import clsx from "clsx";
import { format } from "date-fns";
import { eq } from "drizzle-orm";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { db } from "../../../../app/_layout";
import { deleteEvent } from "../../../db/events";
import { eventsTable } from "../../../db/schema";
import { SelectEvent, SelectWorkout } from "../../../db/types";
import {
  cancelTraining,
  getWorkoutForEvent,
  hasTemplate,
  startWorkout,
} from "../../../db/workoutSession";
import { resolveEventPreset } from "../../../workout/planWorkout";
import { Field } from "../../ui/Field";
import { StartWorkoutSheet } from "../../workout/StartWorkoutSheet";
import { ensureNoActiveWorkout } from "../../workout/useStartWorkout";
import { useModal } from "../../../hooks/ModalContext";
import { P } from "../../P";
import { ColorPicker } from "../ColorPicker";
import { useEvent } from "../../../hooks/EventContext";
import { onDataChanged } from "../../../data/onDataChanged";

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

  const preset = selectedEvent ? resolveEventPreset(selectedEvent, presets) : null;

  useEffect(() => {
    if (!selectedEvent || !isEditEventModalVisible) return;
    setWorkout(null);
    setCanStart(false);
    setCancelling(false);
    getWorkoutForEvent(selectedEvent.id).then(setWorkout);
    if (preset) hasTemplate(preset.id).then(setCanStart);
    else setCanStart(false);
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

  return (
    <Modal
      visible={isEditEventModalVisible}
      onRequestClose={closeModal}
      transparent
      animationType="slide"
    >
      <Pressable
        onPress={closeModal}
        className="absolute top-0 left-0 w-full h-full bg-neutral-950 opacity-80"
      />
      {/* <View className="items-center justify-center p-5 mx-2 mt-auto mb-auto rounded-md bg-modal">
        <P>{selectedEvent?.title}</P>
        <P>{selectedEvent?.id}</P>
        <Button title="Close" onPress={() => setIsEditEventModalVisible(false)} />
      </View> */}
      <View className="p-8 mx-2 my-auto rounded-3xl bg-modal">
        <View className="mb-8">
          <P className="text-lg" fontFamily="Rubik-Medium">
            {format(start, "dd-MM-yyyy")}
          </P>
        </View>
        <View className="flex items-center">
          <P className="text-3xl" fontFamily="Rubik-Medium">
            {event.title}
          </P>
        </View>
        <View className="flex-row justify-around mt-16">
          <Pressable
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
          >
            <FontAwesome name="trash" size={24} color="red" className="" />
          </Pressable>
          <Pressable
            onPress={async () => {
              const locked = !event.locked;

              await db.update(eventsTable).set({ locked }).where(eq(eventsTable.id, id));
              updateEvent({ locked });
              onDataChanged();
            }}
          >
            {event.locked ? (
              <FontAwesome name="lock" size={24} color="white" className="" />
            ) : (
              <FontAwesome name="unlock-alt" size={24} color="white" className="" />
            )}
          </Pressable>
          <Pressable
            onPress={() => setIsColorPickerModalVisible(true)}
            className={clsx("m-2 rounded-full size-7")}
            style={{ backgroundColor: event.color }}
          />

          <ColorPicker
            onPick={async color => {
              await db.update(eventsTable).set({ color }).where(eq(eventsTable.id, id));
              updateEvent({ color });
              onDataChanged();
            }}
          />
        </View>
        <View className="gap-2.5 mt-8">
          {!workout && canStart && (
            <Pressable
              onPress={async () =>
                (await ensureNoActiveWorkout(reloadWorkoutStatus, closeModal)) && setStarting(true)
              }
              className="items-center justify-center h-[52px] rounded-[14px] bg-primary"
            >
              <P className="text-base text-white" fontFamily="Rubik-SemiBold">
                Start workout
              </P>
            </Pressable>
          )}
          {workout?.status === "active" && (
            <Pressable
              onPress={() => {
                closeModal();
                router.push(`/workout/${workout.id}`);
              }}
              className="items-center justify-center h-[52px] rounded-[14px] bg-primary"
            >
              <P className="text-base text-white" fontFamily="Rubik-SemiBold">
                Resume
              </P>
            </Pressable>
          )}
          {workout?.status === "finished" && (
            <Pressable
              onPress={() => {
                closeModal();
                router.push(`/workout/${workout.id}`);
              }}
              className="items-center justify-center h-[52px] rounded-[14px] bg-[#2c2c2b]"
            >
              <P className="text-base" fontFamily="Rubik-Medium">
                View workout
              </P>
            </Pressable>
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
                <Pressable
                  onPress={async () => {
                    await cancelTraining(event, preset?.id ?? null, cancelNote);
                    setCancelling(false);
                    setCancelNote("");
                    reloadWorkoutStatus();
                  }}
                  className="items-center justify-center h-11 rounded-[14px] bg-[#3a2321]"
                >
                  <P className="text-base text-[#ff6961]">Save as not trained</P>
                </Pressable>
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
      </View>
    </Modal>
  );
};
