import { Icon, type IconName } from "../../ui/Icon";
import DateTimePicker from "@react-native-community/datetimepicker";
import { format, isToday, set } from "date-fns";
import { eq } from "drizzle-orm";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { db } from "../../../../app/_layout";
import { loadExercises } from "../../../db/exercises";
import { deleteEvent } from "../../../db/events";
import { eventsTable } from "../../../db/schema";
import { loadTemplate } from "../../../db/templates";
import { SelectEvent, SelectExercise, SelectTemplateItem, SelectWorkout } from "../../../db/types";
import {
  getWorkoutForEvent,
  hasTemplate,
  logPastWorkout,
  saveOutcome,
  startWorkout,
} from "../../../db/workoutSession";
import { isOutcome, Outcome, outcomeIcon, outcomeText } from "../../../workout/eventOutcome";
import { isRestPreset } from "../../../utils/presets";
import { deleteWorkout } from "../../../db/workouts";
import { saveDayPain } from "../../../db/pain";
import { DayPainSheet } from "../DayPainSheet";
import { BodyLogSheet } from "../../bodyLog/BodyLogSheet";
import { DayLogList } from "../../bodyLog/DayLogList";
import type { BodyLogKind } from "../../../workout/bodyLog";
import { resolveEventPreset } from "../../../workout/planWorkout";
import { sortLayout } from "../../../workout/templateLayout";
import { Field } from "../../ui/Field";
import { Lip } from "../../ui/Lip";
import { PopoverMenu } from "../../ui/PopoverMenu";
import { AskSheet } from "../../ui/AskSheet";
import { Sheet } from "../../ui/Sheet";
import { ensureNoActiveWorkout } from "../../workout/useStartWorkout";
import { useModal } from "../../../hooks/ModalContext";
import { P } from "../../P";
import { HeroBackdrop, HeroIconButton } from "../../presets/PresetHero";
import { RealButton } from "../../ui/RealButton";
import { ColorPicker } from "../ColorPicker";
import { RoutinePreview } from "./RoutinePreview";
import { EndsRow } from "../EndsRow";
import { useEndPick } from "../../../hooks/EndPickContext";
import { DayOffToggles } from "../DayOffToggles";
import { dayOffFlags, dayOffOf, type DayOff } from "../../../workout/trip";
import { eventDays, spanCaption, spanEnd } from "../../../utils/eventSpan";
import { useEvent } from "../../../hooks/EventContext";
import { onDataChanged } from "../../../data/onDataChanged";
import { loadUsualTimes } from "../../../db/sectionTimes";
import { defaultLogTimes, isPastDay, logEnd } from "../../../workout/pastLog";
import { formatDuration } from "../../../workout/sectionTimes";
import { StepButton } from "../../ui/StepButton";

/** "Took" steps by a quarter of an hour, from 15 min to 12 h */
const TOOK_STEP = 15;
const TOOK_MAX = 12 * 60;

/** A raised action under the routine (Edit routine, Log pain): a tinted icon tile and a label. */
const ActionChip = ({
  label,
  icon,
  tile,
  iconColor,
  onPress,
}: {
  label: string;
  icon: IconName;
  /** The icon tile's background */
  tile: string;
  /** Left out for the body-log kinds, whose icons are multi-tone */
  iconColor?: string;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    className="flex-1"
  >
    {({ pressed }) => (
      <Lip
        pressed={pressed}
        lip={4}
        sink={2}
        color="#2c2c2b"
        lipColor="#121212"
        radius={16}
        style={{
          shadowColor: "#000",
          shadowOpacity: 0.4,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 3 },
          elevation: pressed ? 1 : 4,
        }}
        faceClassName="flex-row items-center gap-2.5 px-3 py-3"
      >
        <View
          className="items-center justify-center rounded-[10px] size-9"
          style={{ backgroundColor: tile }}
        >
          <Icon name={icon} size={18} color={iconColor} />
        </View>
        <P
          className="shrink text-[15px] text-[#E5E5E7]"
          fontFamily="Rubik-Medium"
          numberOfLines={1}
        >
          {label}
        </P>
      </Lip>
    )}
  </Pressable>
);

/** The body-log kinds, one chip each, as on the add sheet's tiles */
const BODY_CHIPS: { kind: BodyLogKind; label: string; tile: string }[] = [
  { kind: "pain", label: "Pain", tile: "#ff5a5a33" },
  { kind: "off", label: "Feels off", tile: "#5e5ce633" },
  { kind: "massage", label: "Massage", tile: "#bf5af233" },
  { kind: "unwell", label: "Unwell", tile: "#64d2ff33" },
];

interface Props {
  selectedEvent: SelectEvent | null;
}

export const EditEventModal = ({ selectedEvent }: Props) => {
  const { isEditEventModalVisible, setIsEditEventModalVisible, setIsColorPickerModalVisible } =
    useModal();
  const endPick = useEndPick();
  const { events, setEvents, presets, workoutStatus, reloadWorkoutStatus } = useEvent();
  const [workout, setWorkout] = useState<SelectWorkout | null>(null);
  const [canStart, setCanStart] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelNote, setCancelNote] = useState("");
  const [items, setItems] = useState<SelectTemplateItem[]>([]);
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [painFor, setPainFor] = useState<"injured" | "log" | "body" | null>(null);
  // The kind a "Log your body" chip opens the body log on
  const [bodyKind, setBodyKind] = useState<BodyLogKind>("pain");
  const [menuOpen, setMenuOpen] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  // A past day's "Log workout": when it started and how long it took
  const [logTimes, setLogTimes] = useState<{ start: Date; minutes: number } | null>(null);
  const [pickingStart, setPickingStart] = useState(false);

  const preset = selectedEvent ? resolveEventPreset(selectedEvent, presets) : null;

  useEffect(() => {
    if (!selectedEvent || !isEditEventModalVisible) return;
    setWorkout(null);
    setCanStart(false);
    setCancelling(false);
    setLogTimes(null);
    setPickingStart(false);
    getWorkoutForEvent(selectedEvent.id).then(setWorkout);
    setItems([]);
    if (preset && isPastDay(selectedEvent, new Date()))
      loadUsualTimes(preset.id).then(u => setLogTimes(defaultLogTimes(selectedEvent, u.totalMs)));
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

  const rest = isRestPreset(preset ?? event);
  const days = eventDays(event);
  // A typed event (no preset) can last several days; a day's outcome doesn't fit one that does
  const multiDay = days > 1;
  // Not started yet: the routine is laid out open above Start, to skim before starting
  const startable = !workout && canStart && !rest;
  // A day gone by can't be started, only logged after the fact
  const past = isPastDay(event, new Date());
  const day = format(new Date(event.start), "yyyy-MM-dd");
  const outcome = async (status: Outcome, note = "") => {
    await saveOutcome(event, preset?.id ?? null, status, note);
    setWorkout(await getWorkoutForEvent(event.id));
    reloadWorkoutStatus();
  };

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
    setMenuOpen(false);
    setAskDelete(false);
    setIsEditEventModalVisible(false);
  };

  const removeEvent = () => {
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
  };

  // A workout logged live in the app has real times: "Today · Sun 13 Dec · 18:30–19:22"
  const done =
    workout?.status === "finished" &&
    workout.source === "app" &&
    workout.startedAt &&
    workout.finishedAt
      ? ` · ${format(new Date(workout.startedAt), "HH:mm")}–${format(new Date(workout.finishedAt), "HH:mm")}`
      : "";
  const dateLabel = multiDay
    ? spanCaption(new Date(start), days)
    : `${isToday(start) ? "Today · " : ""}${format(start, "EEE d MMM")}${done}`;

  const changeDays = async (next: number) => {
    const end = spanEnd(new Date(event.start), next).toISOString();
    updateEvent({ end });
    await db.update(eventsTable).set({ end }).where(eq(eventsTable.id, id));
    onDataChanged();
  };

  const changeDayOff = async (dayOff: DayOff) => {
    const flags = dayOffFlags(dayOff);
    updateEvent(flags);
    await db.update(eventsTable).set(flags).where(eq(eventsTable.id, id));
    onDataChanged();
  };

  const subtitle = items.length
    ? `${items.length} ${items.length === 1 ? "exercise" : "exercises"}`
    : "No exercises";
  // Yellow is too light for white text, as on the calendar pill
  const onColor = event.color === "#eab308" ? "#121212" : "#FFFFFF";

  return (
    <Sheet
      // Steps aside while the last day is tapped on the month
      visible={isEditEventModalVisible && !endPick?.pick}
      onClose={closeModal}
      // Only mounted while open: an empty overlay would still swallow taps on the sheet
      overlay={
        menuOpen ? (
          <PopoverMenu
            visible
            onClose={() => setMenuOpen(false)}
            // Under the ··· button: the grab handle (34) + the header's top padding (16) + the button (44)
            top={100}
            safeArea={false}
            items={[
              {
                key: "colour",
                label: "Colour",
                icon: "palette",
                swatch: event.color,
                onPress: () => setIsColorPickerModalVisible(true),
              },
              {
                key: "delete",
                label: "Delete event",
                icon: "trash",
                destructive: true,
                onPress: () => setAskDelete(true),
              },
            ]}
          />
        ) : undefined
      }
    >
      {/* Header in the event's colour with the preset page's drifting bubbles */}
      <Lip
        lip={5}
        color={event.color}
        lipColor="rgba(0,0,0,0.35)"
        radius={22}
        faceClassName="overflow-hidden px-5 pt-4 pb-5"
      >
        <HeroBackdrop />
        <View className="absolute top-4 right-4" style={{ zIndex: 1 }}>
          <HeroIconButton icon="more" label="More options" onPress={() => setMenuOpen(true)} />
        </View>
        {/* Right padding keeps the date and title clear of the ··· button */}
        <P
          className="pr-12 text-[13px]"
          fontFamily="Rubik-Medium"
          style={{ color: onColor, opacity: 0.8 }}
        >
          {dateLabel}
        </P>
        <P
          className="mt-0.5 pr-12 text-[34px] leading-[40px]"
          style={{ color: onColor }}
          fontFamily="Rubik-ExtraBold"
          numberOfLines={2}
          accessibilityRole="header"
        >
          {event.trip ? `✈ ${event.title}` : event.title}
        </P>
        <P
          className="text-[14px]"
          fontFamily="Rubik-Medium"
          style={{ color: onColor, opacity: 0.8 }}
        >
          {subtitle}
        </P>
      </Lip>

      {startable && items.length > 0 && (
        <RoutinePreview items={items} exercises={exercises} folded={false} />
      )}
      <View className="gap-2.5">
        {startable && past && logTimes && (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Started at ${format(logTimes.start, "HH:mm")}`}
              accessibilityHint="Opens a clock to change when it started"
              onPress={() => setPickingStart(true)}
              className="flex-row items-center gap-3 h-[52px] px-4 rounded-[14px] bg-[#2c2c2b]"
            >
              <P className="flex-1 text-[17px] text-[#a1a1a6]">Started</P>
              <P className="text-[17px]" fontFamily="Rubik-Medium">
                {format(logTimes.start, "HH:mm")}
              </P>
              <P className="text-[20px] text-[#8e8e93]">›</P>
            </Pressable>
            <View className="flex-row items-center gap-3 h-[52px] pl-4 pr-1.5 rounded-[14px] bg-[#2c2c2b]">
              <P className="flex-1 text-[17px] text-[#a1a1a6]">Took</P>
              <StepButton
                icon="remove"
                label="15 minutes less"
                disabled={logTimes.minutes <= TOOK_STEP}
                onStep={() =>
                  setLogTimes(
                    t => t && { ...t, minutes: Math.max(TOOK_STEP, t.minutes - TOOK_STEP) }
                  )
                }
              />
              <P className="min-w-[84px] text-center text-[17px]" fontFamily="Rubik-Medium">
                {formatDuration(logTimes.minutes * 60_000)}
              </P>
              <StepButton
                icon="add"
                label="15 minutes more"
                disabled={logTimes.minutes >= TOOK_MAX}
                onStep={() =>
                  setLogTimes(
                    t => t && { ...t, minutes: Math.min(TOOK_MAX, t.minutes + TOOK_STEP) }
                  )
                }
              />
            </View>
            {pickingStart && (
              <DateTimePicker
                value={logTimes.start}
                mode="time"
                is24Hour
                display={Platform.OS === "ios" ? "spinner" : "default"}
                themeVariant="dark"
                onChange={(e, picked) => {
                  if (Platform.OS === "android") setPickingStart(false);
                  if (e.type === "set" && picked)
                    // Only the time changes: the workout stays on the event's day
                    setLogTimes(
                      t =>
                        t && {
                          ...t,
                          start: set(t.start, {
                            hours: picked.getHours(),
                            minutes: picked.getMinutes(),
                          }),
                        }
                    );
                }}
              />
            )}
            <RealButton
              title="Log workout"
              color={event.color}
              onPress={() => {
                if (!preset || workout) return; // double tap: the first one already created it
                const id = logPastWorkout({
                  eventId: event.id,
                  presetId: preset.id,
                  startedAt: logTimes.start,
                  finishedAt: logEnd(logTimes.start, logTimes.minutes),
                });
                setWorkout({ id } as SelectWorkout);
                closeModal();
                reloadWorkoutStatus();
                router.push({ pathname: "/workout/[id]", params: { id, log: "1" } });
              }}
            />
          </>
        )}
        {startable && !past && (
          <RealButton
            title="Start workout"
            color={event.color}
            onPress={async () => {
              if (!preset || !(await ensureNoActiveWorkout(reloadWorkoutStatus, closeModal)))
                return;
              if (workout) return; // double tap: the first start already created it
              const id = startWorkout({ eventId: event.id, presetId: preset.id });
              setWorkout({ id } as SelectWorkout);
              closeModal();
              reloadWorkoutStatus();
              router.push(`/workout/${id}`);
            }}
          />
        )}
        {workout?.status === "active" && (
          <RealButton
            title="Resume"
            color={event.color}
            onPress={() => {
              closeModal();
              router.push(`/workout/${workout.id}`);
            }}
          />
        )}
        {workout?.status === "finished" && workout.source === "app" && (
          <RealButton
            title="See results"
            color={event.color}
            onPress={() => {
              closeModal();
              // Opens the workout with its finish page already up
              router.push({ pathname: "/workout/[id]", params: { id: workout.id, results: "1" } });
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
        {workout && isOutcome(workout.status) && (
          <View className="items-center gap-1">
            <View className="flex-row items-center gap-1.5">
              {outcomeIcon(workout.status) && (
                <Icon name={outcomeIcon(workout.status)!} size={16} />
              )}
              <P className="flex-shrink text-center text-[#a1a1a6]">
                {outcomeText(workout.status, workout.note)}
              </P>
            </View>
            {/* Outcomes save on one tap, so a mis-tap needs an easy way back */}
            <Pressable
              accessibilityRole="button"
              onPress={async () => {
                deleteWorkout(workout.id);
                setWorkout(null);
                reloadWorkoutStatus();
              }}
              hitSlop={8}
            >
              <P className="text-[15px] text-primary">Undo</P>
            </Pressable>
          </View>
        )}
        {!preset && !workout && (
          <>
            <EndsRow
              start={new Date(event.start)}
              days={days}
              onChange={changeDays}
              mark={{ kind: "bar", title: event.title, color: event.color, eventId: id }}
            />
            <DayOffToggles value={dayOffOf(event)} days={days} onChange={changeDayOff} />
          </>
        )}
        {!workout && rest && !multiDay && (
          // A rest day can't be "not trained": it went as planned, you trained anyway, or you were sick
          <View className="gap-2.5">
            <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">How did it go?</P>
            <RealButton variant="success" title="Rested" onPress={() => outcome("rested")} />
            <View className="flex-row gap-2.5">
              <View className="flex-1">
                <RealButton
                  variant="neutral"
                  title="Didn't rest"
                  onPress={() => outcome("didnt_rest")}
                />
              </View>
              <View className="flex-1">
                <RealButton
                  variant="neutral"
                  icon="thermometer"
                  title="Sick"
                  onPress={() => outcome("sick")}
                />
              </View>
            </View>
            <View className="flex-row gap-2.5">
              <View className="flex-1">
                <RealButton
                  variant="neutral"
                  icon="bandage"
                  title="Injured"
                  onPress={() => setPainFor("injured")}
                />
              </View>
              <View className="flex-1" />
            </View>
          </View>
        )}
        {!workout &&
          !rest &&
          !multiDay &&
          (cancelling ? (
            <View className="gap-2">
              <Field
                label="Why? (optional)"
                value={cancelNote}
                onChangeText={setCancelNote}
                placeholder="e.g. knee pain"
                autoFocus
              />
              <RealButton
                variant="danger"
                title="Save as not trained"
                onPress={async () => {
                  await outcome("cancelled", cancelNote);
                  setCancelling(false);
                  setCancelNote("");
                }}
              />
            </View>
          ) : (
            <View className="gap-2.5">
              <View className="flex-row gap-2.5">
                <View className="flex-1">
                  <RealButton
                    variant="neutral"
                    size="pill"
                    icon="moon"
                    title="Didn't train"
                    onPress={() => setCancelling(true)}
                  />
                </View>
                <View className="flex-1">
                  <RealButton
                    variant="neutral"
                    size="pill"
                    icon="thermometer"
                    title="Sick"
                    onPress={() => outcome("sick")}
                  />
                </View>
              </View>
              <View className="flex-row gap-2.5">
                <View className="flex-1">
                  <RealButton
                    variant="neutral"
                    size="pill"
                    icon="bandage"
                    title="Injured"
                    onPress={() => setPainFor("injured")}
                  />
                </View>
                <View className="flex-1" />
              </View>
            </View>
          ))}
      </View>
      {/* After the day is settled the routine folds away until you want it */}
      {!rest && !startable && items.length > 0 && (
        <RoutinePreview items={items} exercises={exercises} />
      )}
      <View className="flex-row gap-2">
        {preset && !rest && (
          <ActionChip
            label="Edit routine"
            icon="edit"
            tile="#4f8cff33"
            iconColor="#6fa0ff"
            onPress={() => {
              closeModal();
              router.push(`/presets/${preset.id}`);
            }}
          />
        )}
      </View>
      <View className="gap-2">
        <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Log your body</P>
        {[BODY_CHIPS.slice(0, 2), BODY_CHIPS.slice(2)].map((row, i) => (
          <View key={i} className="flex-row gap-2">
            {row.map(chip => (
              <ActionChip
                key={chip.kind}
                label={chip.label}
                icon={chip.kind}
                tile={chip.tile}
                onPress={() => {
                  // An injured day keeps editing the injury's spots; other days get a body log
                  if (chip.kind === "pain" && workout?.status === "injured") {
                    setPainFor("log");
                    return;
                  }
                  setBodyKind(chip.kind);
                  setPainFor("body");
                }}
              />
            ))}
          </View>
        ))}
      </View>
      <DayLogList date={day} />
      {painFor === "injured" && (
        <DayPainSheet
          date={day}
          workoutId={null}
          fresh
          onClose={() => setPainFor(null)}
          onSave={async entries => {
            setPainFor(null);
            const workoutId = await saveOutcome(event, preset?.id ?? null, "injured");
            saveDayPain(day, workoutId, entries);
            setWorkout(await getWorkoutForEvent(event.id));
            reloadWorkoutStatus();
          }}
        />
      )}
      {painFor === "log" && (
        // On an injured day this edits the injury's spots, so the same pain isn't stored twice
        <DayPainSheet
          date={day}
          workoutId={workout?.status === "injured" ? workout.id : null}
          onClose={() => setPainFor(null)}
          onSave={entries => {
            saveDayPain(day, workout?.status === "injured" ? workout.id : null, entries);
            setPainFor(null);
          }}
        />
      )}
      {painFor === "body" && (
        <BodyLogSheet date={day} initialKind={bodyKind} onClose={() => setPainFor(null)} />
      )}
      {askDelete && (
        // A logged workout is kept and only loses its link to the day (deleteEvent)
        <AskSheet
          title="Delete this event?"
          body={
            multiDay
              ? `All ${days} days leave the calendar. Workouts on those days are kept.`
              : "It leaves the calendar. A workout you logged on it is kept."
          }
          onCancel={() => setAskDelete(false)}
        >
          <RealButton variant="danger" icon="trash" title="Delete" onPress={removeEvent} />
        </AskSheet>
      )}
      <ColorPicker
        onPick={async color => {
          await db.update(eventsTable).set({ color }).where(eq(eventsTable.id, id));
          updateEvent({ color });
          onDataChanged();
        }}
      />
    </Sheet>
  );
};
