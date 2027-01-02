import { addDays, format } from "date-fns";
import type { LoggedBody } from "../../../db/bodyLog";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { db } from "../../../../app/_layout";
import { colors } from "../../../config";
import {
  createPreset,
  archivePreset,
  loadPresets,
  applyPinOrder,
  setPresetPinned,
  updatePreset,
} from "../../../db/presets";
import { deleteEvent } from "../../../db/events";
import { eventsTable } from "../../../db/schema";
import { SelectEvent, SelectPreset } from "../../../db/types";
import { useEvent } from "../../../hooks/EventContext";
import { useModal } from "../../../hooks/ModalContext";
import { useSelect } from "../../../hooks/SelectContext";
import { onDataChanged } from "../../../data/onDataChanged";
import { isRestPreset, MAX_PINNED, pinnedPresets, visiblePresets } from "../../../utils/presets";
import { hasTemplate, logPastWorkout, updateWorkout } from "../../../db/workoutSession";
import { deleteWorkout } from "../../../db/workouts";
import { loadUsualTimes } from "../../../db/sectionTimes";
import { defaultLogTimes, isPastDay, logEnd } from "../../../workout/pastLog";
import type { LogTimes } from "../PastLogFields";
import { Sheet } from "../../ui/Sheet";
import { AddedToast } from "./AddedToast";
import { AddView } from "./AddView";
import { BodyLogSheet } from "../../bodyLog/BodyLogSheet";
import { FoodLogSheet } from "../../food/FoodLogSheet";
import { useEndPick } from "../../../hooks/EndPickContext";
import type { BodyLogKind } from "../../../workout/bodyLog";
import { ymd } from "../../../workout/guardrails/history";
import { dayOffFlags, type DayOff } from "../../../workout/trip";
import { spanEnd } from "../../../utils/eventSpan";
import { AllPresetsView, PresetMenu } from "./AllPresetsView";
import { MakeWorkoutView } from "./MakeWorkoutView";
import { MadeWorkoutView } from "./MadeWorkoutView";
import { useWorkoutMaker } from "./useWorkoutMaker";
import { ensureNoActiveWorkout } from "../../workout/useStartWorkout";
import { saveGeneratedPreset, startGeneratedWorkout } from "../../../db/generatedWorkout";
import { presetTitle } from "../../../workout/generate";

/** "make" and "made" are Make a workout's picks and the workout it made */
type SheetView = "add" | "all" | "make" | "made";

const DEFAULT_COLOR = colors.events.kuldne;
const DAY_KEY = "dd-MM-yyyy";

export const AddSheet = () => {
  const { isCreateEventModalVisible: visible, setIsCreateEventModalVisible } = useModal();
  const endPick = useEndPick();
  const { presets, setPresets, setEvents, reloadEvents, reloadWorkoutStatus } = useEvent();
  const { selectedDate, setSelectedDate } = useSelect();

  const [view, setView] = useState<SheetView>("add");
  const [allReturnsTo, setAllReturnsTo] = useState<SheetView>("add");
  const [allStartsCreating, setAllStartsCreating] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<number | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [customColor, setCustomColor] = useState(DEFAULT_COLOR);
  // Days a typed event lasts; presets are always one day
  const [spanDays, setSpanDays] = useState(1);
  const [dayOff, setDayOff] = useState<DayOff>(null);
  // The toast after adding, or after logging a past day (with the workout Undo removes too)
  const [addedEvent, setAddedEvent] = useState<SelectEvent | null>(null);
  const [loggedWorkoutId, setLoggedWorkoutId] = useState<string | null>(null);
  // A tile is being dragged in All presets: the sheet must not take the drag too
  const [sorting, setSorting] = useState(false);
  // The body log tab to open on, or null while it is closed
  const [logging, setLogging] = useState<BodyLogKind | null>(null);
  // A logged body log being edited; kept out here, as the sheet unmounts while an end is picked
  const [editingLog, setEditingLog] = useState<LoggedBody | null>(null);
  // Log food is open, for the picked day
  const [loggingFood, setLoggingFood] = useState(false);
  // A routine picked on a day gone by: when it was done, to log it straight away
  // Tagged with the routine and day they were loaded for, so a stale pick never shows
  const [loggedTimes, setLoggedTimes] = useState<{ key: string; times: LogTimes } | null>(null);
  // How hard it was, optional: tagged like the times, so it clears with a new pick
  const [loggedRpe, setLoggedRpe] = useState<{ key: string; rpe: number } | null>(null);

  const date = selectedDate ?? new Date();
  const maker = useWorkoutMaker();

  const refreshPresets = async () => setPresets(await loadPresets());

  useEffect(() => {
    refreshPresets();
  }, []);

  // A preset's exercises were opened from All presets: coming back reopens All presets
  const reopenAll = useRef(false);
  const [menuId, setMenuId] = useState<number | null>(null);

  // Every open starts fresh on the add view (or on All presets when coming back to it)
  useEffect(() => {
    if (!visible) return;

    setView(reopenAll.current ? "all" : "add");
    reopenAll.current = false;
    setMenuId(null);
    setSelectedPresetId(null);
    setCustomTitle("");
    setCustomColor(DEFAULT_COLOR);
    setSpanDays(1);
    setDayOff(null);
  }, [visible]);

  const close = () => setIsCreateEventModalVisible(false);

  const openTemplate = (preset: SelectPreset) => {
    reopenAll.current = view === "all";
    close();
    router.push(`/presets/${preset.id}`);
  };

  useFocusEffect(
    useCallback(() => {
      if (reopenAll.current) setIsCreateEventModalVisible(true);
    }, [setIsCreateEventModalVisible])
  );

  const menuPreset = view === "all" ? (presets.find(p => p.id === menuId) ?? null) : null;

  const selectedPreset = presets.find(p => p.id === selectedPresetId);
  const target = selectedPreset
    ? { title: selectedPreset.title, color: selectedPreset.color, presetId: selectedPreset.id }
    : customTitle.trim()
      ? { title: customTitle.trim(), color: customColor, presetId: null }
      : null;

  const days = target && !target.presetId ? spanDays : 1;

  // A past day asks when the routine was done, with the routine's usual length
  const dateIso = date.toISOString();
  const logKey =
    visible &&
    selectedPreset &&
    !isRestPreset(selectedPreset) &&
    isPastDay({ start: dateIso }, new Date())
      ? `${selectedPreset.id}|${dateIso}`
      : null;
  useEffect(() => {
    if (!logKey || !selectedPresetId) return;
    let live = true;
    hasTemplate(selectedPresetId).then(async has => {
      if (!has || !live) return;
      const usual = await loadUsualTimes(selectedPresetId);
      if (live)
        setLoggedTimes({ key: logKey, times: defaultLogTimes({ start: dateIso }, usual.totalMs) });
    });
    return () => {
      live = false;
    };
  }, [logKey]);
  const logTimes = logKey && loggedTimes?.key === logKey ? loggedTimes.times : null;
  const setLogTimes = (times: LogTimes) => logKey && setLoggedTimes({ key: logKey, times });
  const rpe = logKey && loggedRpe?.key === logKey ? loggedRpe.rpe : null;
  const setRpe = (n: number | null) =>
    setLoggedRpe(logKey && n != null ? { key: logKey, rpe: n } : null);

  const insertEvent = async (t: NonNullable<typeof target>) => {
    const [event] = await db
      .insert(eventsTable)
      .values({
        ...t,
        start: date.toISOString(),
        end: spanEnd(date, days).toISOString(),
        ...dayOffFlags(t.presetId ? null : dayOff),
      })
      .returning();

    setEvents(prev => {
      const next = new Map(prev);
      const dayKey = format(event.start, DAY_KEY);
      next.set(dayKey, [...(prev.get(dayKey) ?? []), event]);
      return next;
    });
    onDataChanged();
    return event;
  };

  const logBusy = useRef(false);
  const logWorkout = async () => {
    if (!target?.presetId || !logTimes || logBusy.current) return; // double tap
    logBusy.current = true;
    try {
      const event = await insertEvent(target);
      const id = logPastWorkout({
        eventId: event.id,
        presetId: target.presetId,
        startedAt: logTimes.start,
        finishedAt: logEnd(logTimes.start, logTimes.minutes),
      });
      if (rpe != null) await updateWorkout(id, { rpe });
      // Done: back to the calendar, where the day now reads as trained
      close();
      reloadWorkoutStatus();
      setLoggedWorkoutId(id);
      setAddedEvent(event);
    } finally {
      logBusy.current = false;
    }
  };

  const addEvent = async () => {
    if (!target) return;

    const event = await insertEvent(target);
    close();
    setLoggedWorkoutId(null);
    setAddedEvent(event);
  };

  const undoAdd = async (event: SelectEvent) => {
    setAddedEvent(null);
    if (loggedWorkoutId) {
      deleteWorkout(loggedWorkoutId);
      setLoggedWorkoutId(null);
      reloadWorkoutStatus();
    }
    deleteEvent(event.id);

    setEvents(prev => {
      const next = new Map(prev);
      const dayKey = format(event.start, DAY_KEY);
      next.set(
        dayKey,
        (prev.get(dayKey) ?? []).filter(e => e.id !== event.id)
      );
      return next;
    });
    onDataChanged();
  };

  const openAll = (from: SheetView, creating = false) => {
    setAllReturnsTo(from);
    setAllStartsCreating(creating);
    setView("all");
  };

  const togglePin = async (preset: SelectPreset) => {
    const ok = await setPresetPinned(presets, preset.id, !preset.pinned);

    if (!ok) {
      Alert.alert(`You can pin up to ${MAX_PINNED}`, "Unpin one first to make room.");
      return;
    }
    refreshPresets();
  };

  const confirmDelete = (preset: SelectPreset) => {
    Alert.alert(
      `Archive ${preset.title}?`,
      "It disappears from your presets. Calendar events and workout history stay.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: async () => {
            await archivePreset(preset.id);
            if (selectedPresetId === preset.id) setSelectedPresetId(null);
            refreshPresets();
          },
        },
      ]
    );
  };

  const goBack = () => {
    if (view === "all") setView(allReturnsTo);
    else if (view === "make") setView("add");
    else if (view === "made") setView("make");
    else close();
  };

  const openMaker = () => {
    maker.reset();
    setView("make");
  };

  // A second tap before the preset or workout is made would make two
  const makerBusy = useRef(false);
  const saveMade = async () => {
    const made = maker.made;
    if (!made || maker.saved || makerBusy.current) return;
    makerBusy.current = true;
    try {
      maker.setSaved(await saveGeneratedPreset(presets, presetTitle(made.groups), made.rows));
      refreshPresets();
    } finally {
      makerBusy.current = false;
    }
  };
  const startMade = async () => {
    const made = maker.made;
    if (!made || makerBusy.current) return;
    makerBusy.current = true;
    try {
      if (!(await ensureNoActiveWorkout(reloadWorkoutStatus))) return;
      const id = await startGeneratedWorkout(
        presets,
        presetTitle(made.groups),
        made.rows,
        maker.saved
      );
      close();
      refreshPresets();
      reloadEvents();
      reloadWorkoutStatus();
      router.push(`/workout/${id}`);
    } finally {
      makerBusy.current = false;
    }
  };

  return (
    <>
      {/* All presets has its own scrolling list, so the sheet fills instead of scrolling */}
      <Sheet
        // Steps aside while the last day is tapped on the month; its state stays
        visible={visible && !endPick?.pick}
        onClose={close}
        onBack={menuPreset ? () => setMenuId(null) : goBack}
        locked={sorting}
        // The ⋯ menu covers the whole sheet, padding included, so no lighter edge shows around it
        overlay={
          menuPreset && (
            <PresetMenu
              preset={menuPreset}
              canPinMore={pinnedPresets(visiblePresets(presets)).length < MAX_PINNED}
              onClose={() => setMenuId(null)}
              onEdit={async (title, color, emoji) => {
                setMenuId(null);
                await updatePreset(menuPreset.id, { title, color, emoji });
                refreshPresets();
                // Its calendar events were recoloured too
                reloadEvents();
              }}
              onOpenTemplate={() => {
                setMenuId(null);
                openTemplate(menuPreset);
              }}
              onTogglePin={() => {
                setMenuId(null);
                togglePin(menuPreset);
              }}
              onDelete={() => {
                setMenuId(null);
                confirmDelete(menuPreset);
              }}
            />
          )
        }
        tall={view === "all"}
        fill={view === "all"}
        hideScrollbar
      >
        {view === "add" && (
          <AddView
            presets={visiblePresets(presets)}
            date={date}
            onChangeDay={delta => setSelectedDate(addDays(date, delta))}
            selectedPresetId={selectedPresetId}
            onSelectPreset={id => {
              setSelectedPresetId(id);
              setCustomTitle("");
            }}
            customTitle={customTitle}
            onChangeCustomTitle={title => {
              setCustomTitle(title);
              if (title.trim()) setSelectedPresetId(null);
            }}
            customColor={customColor}
            onChangeCustomColor={setCustomColor}
            spanDays={spanDays}
            onChangeSpanDays={setSpanDays}
            dayOff={dayOff}
            onChangeDayOff={setDayOff}
            addLabel={
              !target
                ? null
                : days > 1
                  ? `Add ${days} days`
                  : `Add ${target.title} to ${format(date, "EEE d MMM")}`
            }
            addColor={target?.color ? target.color : null}
            onAdd={addEvent}
            pastLog={
              logTimes && target
                ? {
                    times: logTimes,
                    onChange: setLogTimes,
                    rpe,
                    onChangeRpe: setRpe,
                    onLog: logWorkout,
                    title: target.title,
                  }
                : null
            }
            onOpenAll={() => openAll("add")}
            onOpenEdit={() => openAll("add")}
            onMakeWorkout={openMaker}
            onLogBody={setLogging}
            onEditLog={setEditingLog}
            onLogFood={() => setLoggingFood(true)}
          />
        )}

        {view === "make" && (
          <MakeWorkoutView
            maker={maker}
            onBack={goBack}
            onMake={() => maker.make() && setView("made")}
          />
        )}

        {view === "made" && maker.made && (
          <MadeWorkoutView
            made={maker.made}
            saved={maker.saved != null}
            onBack={goBack}
            onSwap={maker.swap}
            onAddBack={maker.addBack}
            onSave={saveMade}
            onStart={startMade}
          />
        )}

        {view === "all" && (
          <AllPresetsView
            presets={visiblePresets(presets)}
            date={date}
            startCreating={allStartsCreating}
            onBack={goBack}
            onSelect={id => {
              setSelectedPresetId(id);
              setCustomTitle("");
              setView("add");
            }}
            onCreate={async (title, color, emoji) => {
              const preset = await createPreset(presets, { title, color, emoji });
              await refreshPresets();
              setSelectedPresetId(preset.id);
              setCustomTitle("");
              setView("add");
            }}
            onReorder={async order => {
              await applyPinOrder(visiblePresets(presets), order);
              refreshPresets();
            }}
            onDragging={setSorting}
            onMenu={setMenuId}
          />
        )}
      </Sheet>

      {logging && (
        <BodyLogSheet date={ymd(date)} initialKind={logging} onClose={() => setLogging(null)} />
      )}
      {editingLog && (
        <BodyLogSheet
          date={editingLog.log.date}
          editing={editingLog}
          onClose={() => setEditingLog(null)}
        />
      )}

      {loggingFood && <FoodLogSheet day={date} onClose={() => setLoggingFood(false)} />}

      {addedEvent && (
        <AddedToast
          event={addedEvent}
          verb={loggedWorkoutId ? "logged" : "added"}
          onUndo={() => undoAdd(addedEvent)}
          onDismiss={() => setAddedEvent(null)}
        />
      )}
    </>
  );
};
