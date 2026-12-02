import { add, addDays, format } from "date-fns";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert } from "react-native";
import { db } from "../../../../app/_layout";
import { colors } from "../../../config";
import {
  createPreset,
  archivePreset,
  loadPresets,
  movePinnedPreset,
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
import { MAX_PINNED, visiblePresets } from "../../../utils/presets";
import { Sheet } from "../../ui/Sheet";
import { AddedToast } from "./AddedToast";
import { AddView } from "./AddView";
import { AllPresetsView } from "./AllPresetsView";
import { EditPresetsView } from "./EditPresetsView";

type SheetView = "add" | "all" | "edit";

const DEFAULT_COLOR = colors.events.kollane;
const DAY_KEY = "dd-MM-yyyy";

export const AddSheet = () => {
  const { isCreateEventModalVisible: visible, setIsCreateEventModalVisible } = useModal();
  const { presets, setPresets, setEvents } = useEvent();
  const { selectedDate, setSelectedDate } = useSelect();

  const [view, setView] = useState<SheetView>("add");
  const [allReturnsTo, setAllReturnsTo] = useState<SheetView>("add");
  const [allStartsCreating, setAllStartsCreating] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<number | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [customColor, setCustomColor] = useState(DEFAULT_COLOR);
  const [addedEvent, setAddedEvent] = useState<SelectEvent | null>(null);

  const date = selectedDate ?? new Date();

  const refreshPresets = async () => setPresets(await loadPresets());

  useEffect(() => {
    refreshPresets();
  }, []);

  // Every open starts fresh on the add view
  useEffect(() => {
    if (!visible) return;

    setView("add");
    setSelectedPresetId(null);
    setCustomTitle("");
    setCustomColor(DEFAULT_COLOR);
  }, [visible]);

  const close = () => setIsCreateEventModalVisible(false);

  const openTemplate = (preset: SelectPreset) => {
    close();
    router.push(`/presets/${preset.id}`);
  };

  const selectedPreset = presets.find(p => p.id === selectedPresetId);
  const target = selectedPreset
    ? { title: selectedPreset.title, color: selectedPreset.color, presetId: selectedPreset.id }
    : customTitle.trim()
      ? { title: customTitle.trim(), color: customColor, presetId: null }
      : null;

  const addEvent = async () => {
    if (!target) return;

    const [event] = await db
      .insert(eventsTable)
      .values({
        ...target,
        start: date.toISOString(),
        end: add(date, { hours: 2 }).toISOString(),
      })
      .returning();

    setEvents(prev => {
      const next = new Map(prev);
      const dayKey = format(event.start, DAY_KEY);
      next.set(dayKey, [...(prev.get(dayKey) ?? []), event]);
      return next;
    });
    onDataChanged();

    close();
    setAddedEvent(event);
  };

  const undoAdd = async (event: SelectEvent) => {
    setAddedEvent(null);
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
    else if (view === "edit") setView("add");
    else close();
  };

  return (
    <>
      {/* All presets has its own scrolling list, so the sheet fills instead of scrolling */}
      <Sheet
        visible={visible}
        onClose={close}
        onBack={goBack}
        tall={view === "all"}
        fill={view === "all"}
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
            addLabel={target ? `Add ${target.title} to ${format(date, "EEE d MMM")}` : null}
            addColor={target?.color ? target.color : null}
            onAdd={addEvent}
            onOpenAll={() => openAll("add")}
            onOpenEdit={() => setView("edit")}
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
            onTogglePin={togglePin}
            onDelete={confirmDelete}
            onCreate={async (title, color) => {
              const preset = await createPreset(presets, { title, color });
              await refreshPresets();
              setSelectedPresetId(preset.id);
              setCustomTitle("");
              setView("add");
            }}
            onOpenTemplate={openTemplate}
          />
        )}

        {view === "edit" && (
          <EditPresetsView
            presets={visiblePresets(presets)}
            onDone={() => setView("add")}
            onRename={async (id, title) => {
              await updatePreset(id, { title });
              refreshPresets();
            }}
            onRecolor={async (id, color) => {
              await updatePreset(id, { color });
              refreshPresets();
            }}
            onMove={async (id, direction) => {
              await movePinnedPreset(presets, id, direction);
              refreshPresets();
            }}
            onUnpin={togglePin}
            onDelete={confirmDelete}
            onNew={() => openAll("edit", true)}
            onOpenAll={() => openAll("edit")}
            onOpenTemplate={openTemplate}
          />
        )}
      </Sheet>

      {addedEvent && (
        <AddedToast
          event={addedEvent}
          onUndo={() => undoAdd(addedEvent)}
          onDismiss={() => setAddedEvent(null)}
        />
      )}
    </>
  );
};
