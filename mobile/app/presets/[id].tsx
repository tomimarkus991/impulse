import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { ExerciseForm } from "../../src/components/exercises/ExerciseForm";
import { ExercisePicker } from "../../src/components/exercises/ExercisePicker";
import { P } from "../../src/components/P";
import { PresetHero } from "../../src/components/presets/PresetHero";
import {
  ColorSwatches,
  inputTextStyle,
} from "../../src/components/calendar/addSheet/ColorSwatches";
import { PopoverMenu, type PopoverMenuItem } from "../../src/components/ui/PopoverMenu";
import { RealButton } from "../../src/components/ui/RealButton";
import { TemplateItemCard } from "../../src/components/templates/TemplateItemCard";
import { Sheet } from "../../src/components/ui/Sheet";
import { ensureNoActiveWorkout } from "../../src/components/workout/useStartWorkout";
import { createExercise, loadExercises } from "../../src/db/exercises";
import {
  addTemplateItem,
  loadTemplate,
  removeTemplateItem,
  saveTemplateLayout,
  updateTemplateItem,
} from "../../src/db/templates";
import type { SelectExercise, SelectTemplateItem } from "../../src/db/types";
import { archivePreset, updatePreset } from "../../src/db/presets";
import { startWorkoutNow } from "../../src/db/workoutSession";
import { useEvent } from "../../src/hooks/EventContext";
import { SECTION_LABEL, SECTIONS } from "../../src/workout/labels";
import {
  group,
  moveItem,
  nextGroupLetter,
  nextPosition,
  sortLayout,
  ungroup,
} from "../../src/workout/templateLayout";

export default function TemplateEditorScreen() {
  const presetId = Number(useLocalSearchParams<{ id: string }>().id);
  const { presets, setPresets, reloadEvents, reloadWorkoutStatus } = useEvent();
  const preset = presets.find(p => p.id === presetId);

  const [items, setItems] = useState<SelectTemplateItem[]>([]);
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  // Open cards are tracked here, so a card stays open across reloads. A freshly added card opens.
  const [openIds, setOpenIds] = useState<string[]>([]);
  const toggleOpen = (id: string) =>
    setOpenIds(o => (o.includes(id) ? o.filter(x => x !== id) : [...o, id]));
  const [picking, setPicking] = useState(false);
  const [creatingName, setCreatingName] = useState<string | null>(null);
  // Guards a double tap: the first tap already created the session
  const starting = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // The name and colour sheet: a draft until Save
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftColor, setDraftColor] = useState("");
  const reduceMotion = useReducedMotion();
  // The bottom bar would ride up on the keyboard and cover the field being typed in
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  // Cards glide to their new slot on move/add/remove/group; reduced motion snaps instead
  const motion = reduceMotion
    ? {}
    : {
        // No spring: opening a card resizes the whole list, and a spring made it bounce
        layout: LinearTransition.duration(220).easing(Easing.out(Easing.cubic)),
        entering: FadeIn.duration(200),
        exiting: FadeOut.duration(150),
      };

  const reload = useCallback(async () => {
    const [t, e] = await Promise.all([loadTemplate(presetId), loadExercises()]);
    setItems(t);
    setExercises(e);
  }, [presetId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const byId = useMemo(() => new Map(exercises.map(e => [e.id, e])), [exercises]);
  const sorted = sortLayout(items);

  const add = async (exercise: SelectExercise) => {
    const row = await addTemplateItem({
      presetId,
      exerciseId: exercise.id,
      section: "main",
      position: nextPosition(items, "main"),
      supersetGroup: null,
      sets: 3,
      targetMin: null,
      targetMax: null,
      restSec: null,
      note: null,
    });
    setOpenIds(o => [...o, row.id]);
    setPicking(false);
    reload();
  };

  const applyLayout = (changes: ReturnType<typeof moveItem>) => {
    if (!changes.length) return;
    saveTemplateLayout(changes);
    setSelected([]);
    reload();
  };

  // A section change puts the item at the end of its new section
  const change = async (
    item: SelectTemplateItem,
    changes: Parameters<typeof updateTemplateItem>[1]
  ) => {
    const moved = changes.section && changes.section !== item.section;
    const update = moved
      ? { ...changes, position: nextPosition(items, changes.section!) }
      : changes;
    // Show the change at once; the save and reload follow
    setItems(all => all.map(i => (i.id === item.id ? { ...i, ...update } : i)));
    await updateTemplateItem(item.id, update);
    reload();
  };

  const selectedGroups = [
    ...new Set(
      items
        .filter(i => selected.includes(i.id))
        .map(i => i.supersetGroup)
        .filter(Boolean)
    ),
  ] as string[];

  const archive = () => {
    if (!preset) return;
    Alert.alert(
      `Archive ${preset.title}?`,
      "It disappears from your presets. Calendar events, workout history and its template stay.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: async () => {
            await archivePreset(preset.id);
            setPresets(all =>
              all.map(p =>
                p.id === preset.id ? { ...p, archived: true, pinned: false, position: 0 } : p
              )
            );
            router.back();
          },
        },
      ]
    );
  };

  const openEdit = () => {
    if (!preset) return;
    setDraftTitle(preset.title);
    setDraftColor(preset.color);
    setEditing(true);
  };

  const saveEdit = async () => {
    const title = draftTitle.trim();
    if (!preset || !title) return;
    await updatePreset(preset.id, { title, color: draftColor });
    setPresets(all => all.map(p => (p.id === preset.id ? { ...p, title, color: draftColor } : p)));
    setEditing(false);
  };

  const menuItems: PopoverMenuItem[] = [];
  if (preset && !preset.archived)
    menuItems.push({
      key: "edit",
      label: "Edit name and colour",
      icon: "color-palette-outline",
      onPress: openEdit,
    });
  if (preset && !preset.archived)
    menuItems.push({
      key: "archive",
      label: "Archive preset",
      icon: "archive-outline",
      destructive: true,
      onPress: archive,
    });

  const addButton = (
    <Animated.View key="add" {...motion} style={{ paddingTop: 8 }}>
      <RealButton
        variant={sorted.length ? "neutral" : "primary"}
        icon="add"
        title="Add exercise"
        onPress={() => setPicking(true)}
      />
    </Animated.View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["bottom"]}>
      <PresetHero
        title={preset?.title ?? "Template"}
        subtitle={`${items.length} ${items.length === 1 ? "exercise" : "exercises"}`}
        color={preset?.color ?? "#3a3a39"}
        onMenu={menuItems.length ? () => setMenuOpen(true) : undefined}
      />
      {/* Shrinks the list above the keyboard, so a focused field (e.g. rest) scrolls into view */}
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          contentContainerClassName="gap-3 px-5 pt-4 pb-36"
          keyboardShouldPersistTaps="handled"
        >
          {sorted.length === 0 && (
            <P className="text-center text-[#a1a1a6]">
              No exercises yet. Without exercises this preset stays a plain calendar event.
            </P>
          )}
          {/* One flat list of headers and cards, not a container per section: a card that changes
            section keeps its place in the tree, so it glides over and its picker slides with it */}
          {SECTIONS.flatMap(section => {
            const inSection = sorted.filter(i => i.section === section);
            if (!inSection.length) return [];
            return [
              <Animated.View key={`header-${section}`} {...motion}>
                <P className="pt-3 text-[13px] uppercase tracking-wider text-[#a1a1a6]">
                  {SECTION_LABEL[section]}
                </P>
              </Animated.View>,
              ...inSection.map((item, i) => (
                <Animated.View key={item.id} {...motion}>
                  <TemplateItemCard
                    item={item}
                    exercise={byId.get(item.exerciseId)}
                    selected={selected.includes(item.id)}
                    open={openIds.includes(item.id)}
                    onToggleOpen={() => toggleOpen(item.id)}
                    onToggleSelect={() =>
                      setSelected(s =>
                        s.includes(item.id) ? s.filter(x => x !== item.id) : [...s, item.id]
                      )
                    }
                    onChange={c => change(item, c)}
                    onMove={d => applyLayout(moveItem(items, item.id, d))}
                    onRemove={async () => {
                      await removeTemplateItem(item.id);
                      setSelected(s => s.filter(x => x !== item.id));
                      reload();
                    }}
                    canMoveUp={i > 0}
                    canMoveDown={i < inSection.length - 1}
                  />
                </Animated.View>
              )),
            ];
          })}
          {addButton}
        </ScrollView>

        {!typing && (selected.length > 0 || (items.length > 0 && preset)) && (
          <View className="absolute bottom-0 left-0 right-0 gap-2 px-5 pt-3 pb-8 bg-background">
            {selected.length > 0 ? (
              <>
                <View className="flex-row items-center gap-2">
                  <Ionicons name="link" size={15} color="#0A84FF" />
                  <P className="flex-1 text-[13px] text-[#a1a1a6]">
                    {selected.length === 1 && !selectedGroups.length
                      ? "Select 2+ exercises to make a superset"
                      : `${selected.length} selected for superset`}
                  </P>
                  <Pressable onPress={() => setSelected([])} hitSlop={8}>
                    <P className="text-[13px] text-primary" fontFamily="Rubik-Medium">
                      Clear
                    </P>
                  </Pressable>
                </View>
                {selected.length >= 2 ? (
                  <RealButton
                    variant="neutral"
                    icon="link"
                    title={`Make superset ${nextGroupLetter(items)}`}
                    onPress={() => applyLayout(group(items, selected))}
                  />
                ) : selectedGroups.length > 0 ? (
                  <RealButton
                    variant="neutral"
                    icon="unlink"
                    title={`Split superset ${selectedGroups.join(", ")}`}
                    onPress={() => applyLayout(selectedGroups.flatMap(g => ungroup(items, g)))}
                  />
                ) : null}
              </>
            ) : (
              <RealButton
                icon="play"
                title="Start workout"
                color={preset?.color}
                onPress={async () => {
                  if (!preset || starting.current) return;
                  starting.current = true;
                  if (!(await ensureNoActiveWorkout(reloadWorkoutStatus))) {
                    starting.current = false;
                    return;
                  }
                  const { workoutId } = await startWorkoutNow(preset);
                  reloadEvents();
                  reloadWorkoutStatus();
                  router.replace(`/workout/${workoutId}`);
                }}
              />
            )}
          </View>
        )}
      </KeyboardAvoidingView>

      <Sheet
        visible={picking}
        onClose={() => {
          setPicking(false);
          setCreatingName(null);
        }}
        tall
        // The picker list scrolls itself; the create form needs the sheet's scroll
        fill={creatingName === null}
      >
        {creatingName !== null ? (
          <ExerciseForm
            initialName={creatingName}
            onCancel={() => setCreatingName(null)}
            onSave={async input => {
              const created = await createExercise(input);
              setCreatingName(null);
              await add(created);
            }}
          />
        ) : (
          <ExercisePicker exercises={exercises} onPick={add} onCreate={setCreatingName} />
        )}
      </Sheet>

      <Sheet visible={editing} onClose={() => setEditing(false)}>
        <P className="text-[22px]" fontFamily="Rubik-SemiBold">
          Edit preset
        </P>
        <TextInput
          accessibilityLabel="Preset name"
          value={draftTitle}
          onChangeText={setDraftTitle}
          onSubmitEditing={saveEdit}
          cursorColor="#fff"
          className="h-[52px] px-4 rounded-[14px] text-lg text-white bg-[#2c2c2b]"
          style={[inputTextStyle, { fontFamily: "Rubik-Medium" }]}
        />
        <ColorSwatches selected={draftColor} onSelect={setDraftColor} />
        <P className="text-sm text-[#a1a1a6]">Events already on the calendar keep their colour.</P>
        <RealButton
          title={draftTitle.trim() ? "Save" : "Type a name"}
          color={draftColor || undefined}
          disabled={!draftTitle.trim()}
          onPress={saveEdit}
        />
      </Sheet>

      <PopoverMenu visible={menuOpen} onClose={() => setMenuOpen(false)} items={menuItems} />
    </SafeAreaView>
  );
}
