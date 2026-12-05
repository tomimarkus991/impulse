import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, View } from "react-native";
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
import { PresetEditForm } from "../../src/components/presets/PresetEditForm";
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
import type { SelectEquipment, SelectExercise, SelectTemplateItem } from "../../src/db/types";
import { createEquipment, loadEquipment } from "../../src/db/equipment";
import { EquipmentForm } from "../../src/components/equipment/EquipmentForm";
import { archivePreset, updatePreset } from "../../src/db/presets";
import { isRestPreset } from "../../src/utils/presets";
import { lastStartingLoad, startWorkoutNow } from "../../src/db/workoutSession";
import { useEvent } from "../../src/hooks/EventContext";
import { SECTION_LABEL, SECTIONS } from "../../src/workout/labels";
import { DEFAULT_REST_SEC } from "../../src/workout/restInput";
import { isWarmupName } from "../../src/workout/warmupRoutine";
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
  // The user's bands, for the cards' band chips
  const [bands, setBands] = useState<SelectEquipment[]>([]);
  const [addingBands, setAddingBands] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  // Picking exercises for a superset: cards show a select circle and a tap selects instead of opening
  const [supersetMode, setSupersetMode] = useState(false);
  const endSupersetMode = () => {
    setSupersetMode(false);
    setSelected([]);
  };
  // The open card is tracked here, so it stays open across reloads. A freshly added card opens.
  // One at a time: opening another card closes this one
  const [openIds, setOpenIds] = useState<string[]>([]);
  const toggleOpen = (id: string) => setOpenIds(o => (o.includes(id) ? [] : [id]));
  const [picking, setPicking] = useState(false);
  // Closes the picker's open info or filter panel; set by the picker
  const pickerBack = useRef<(() => boolean) | null>(null);
  const [creatingName, setCreatingName] = useState<string | null>(null);
  // Guards a double tap: the first tap already created the session
  const starting = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // The name and colour sheet
  const [editing, setEditing] = useState(false);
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

  // Only the template: reloading the whole library hands the picker 951 new exercise objects,
  // and redrawing every card for them froze the picker after each add
  const reload = useCallback(async () => setItems(await loadTemplate(presetId)), [presetId]);
  const reloadExercises = useCallback(async () => setExercises(await loadExercises()), []);
  useEffect(() => {
    reload();
    reloadExercises();
    loadEquipment().then(setBands);
  }, [reload, reloadExercises]);

  const byId = useMemo(() => new Map(exercises.map(e => [e.id, e])), [exercises]);
  const activeBands = useMemo(() => bands.filter(b => !b.archived), [bands]);
  const bandNames = useMemo(() => new Map(bands.map(b => [b.id, b.name])), [bands]);
  const sorted = sortLayout(items);

  const add = async (exercise: SelectExercise) => {
    // A Warm-up routine fills its Warm-up section, one set each
    const warmup = !!preset && isWarmupName(preset.title);
    const section = warmup ? "warmup" : "main";
    const row = await addTemplateItem({
      presetId,
      exerciseId: exercise.id,
      section,
      position: nextPosition(items, section),
      supersetGroup: null,
      // One run or warm-up set, three sets of anything else
      sets: warmup || exercise.kind === "distance" ? 1 : 3,
      // A rep exercise starts at 8–12 reps; warm-ups, holds and runs start without a target
      targetMin: !warmup && exercise.kind === "reps" ? 8 : null,
      targetMax: !warmup && exercise.kind === "reps" ? 12 : null,
      // Three minutes between work sets; warm-ups and runs don't rest
      restSec: warmup || exercise.kind === "distance" ? null : DEFAULT_REST_SEC,
      note: null,
      // Last time's kg, so a routine built from past training starts where you are
      loadKg: await lastStartingLoad(exercise.id, presetId),
      setLoadsKg: null,
      bands: null,
    });
    setOpenIds([row.id]);
    reload();
  };

  // The picker's ✓: takes out the newest copy of the exercise, so an earlier one keeps its setup
  const removeLatest = async (exercise: SelectExercise) => {
    const latest = items.filter(i => i.exerciseId === exercise.id).at(-1);
    if (!latest) return;
    await removeTemplateItem(latest.id);
    reload();
  };

  const applyLayout = (changes: ReturnType<typeof moveItem>) => {
    if (!changes.length) return;
    saveTemplateLayout(changes);
    endSupersetMode();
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

  const saveEdit = async (title: string, color: string) => {
    if (!preset) return;
    await updatePreset(preset.id, { title, color });
    setPresets(all => all.map(p => (p.id === preset.id ? { ...p, title, color } : p)));
    // Its calendar events were recoloured too
    reloadEvents();
    setEditing(false);
  };

  const menuItems: PopoverMenuItem[] = [];
  if (preset && !preset.archived)
    menuItems.push({
      key: "edit",
      label: isRestPreset(preset) ? "Edit colour" : "Edit name and colour",
      icon: "color-palette-outline",
      onPress: () => setEditing(true),
    });
  // Rest is built in and can't be archived
  if (preset && !preset.archived && !isRestPreset(preset))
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
          {sorted.length >= 2 && (
            <View className="flex-row justify-end">
              <RealButton
                variant={supersetMode ? "primary" : "neutral"}
                size="pillSm"
                icon={supersetMode ? "close" : "link"}
                title={supersetMode ? "Cancel superset" : "Superset"}
                onPress={() => (supersetMode ? endSupersetMode() : setSupersetMode(true))}
              />
            </View>
          )}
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
                    supersetMode={supersetMode}
                    open={!supersetMode && openIds.includes(item.id)}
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
                    bands={activeBands}
                    bandNames={bandNames}
                    onAddBands={() => setAddingBands(true)}
                  />
                </Animated.View>
              )),
            ];
          })}
          {addButton}
        </ScrollView>

        {!typing && (supersetMode || (items.length > 0 && preset)) && (
          <View className="absolute bottom-0 left-0 right-0 gap-2 px-5 pt-3 pb-8 bg-background">
            {supersetMode ? (
              <>
                <View className="flex-row items-center gap-2">
                  <Ionicons name="link" size={15} color="#0A84FF" />
                  <P className="flex-1 text-[13px] text-[#a1a1a6]">
                    {selected.length === 0
                      ? "Tap exercises to put them in a superset"
                      : selected.length === 1 && !selectedGroups.length
                        ? "Select 2+ exercises to make a superset"
                        : `${selected.length} selected for superset`}
                  </P>
                  {selected.length > 0 && (
                    <Pressable onPress={() => setSelected([])} hitSlop={8}>
                      <P className="text-[13px] text-primary" fontFamily="Rubik-Medium">
                        Clear
                      </P>
                    </Pressable>
                  )}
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
                  const { workoutId } = await startWorkoutNow(preset, presets);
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
        stepBack={() => pickerBack.current?.() ?? false}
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
              await reloadExercises();
              await add(created);
            }}
          />
        ) : (
          <ExercisePicker
            backRef={pickerBack}
            exercises={exercises}
            addedIds={items.map(i => i.exerciseId)}
            onToggle={(e, adding) => (adding ? add(e) : removeLatest(e))}
            onCreate={setCreatingName}
            suggestFor={preset?.title}
          />
        )}
      </Sheet>

      <Sheet visible={editing} onClose={() => setEditing(false)}>
        {preset && <PresetEditForm title={preset.title} color={preset.color} onSave={saveEdit} />}
      </Sheet>

      <Sheet visible={addingBands} onClose={() => setAddingBands(false)}>
        <EquipmentForm
          onCancel={() => setAddingBands(false)}
          onSave={async input => {
            await createEquipment(input, Math.max(-1, ...bands.map(b => b.position)) + 1);
            setBands(await loadEquipment());
            setAddingBands(false);
          }}
        />
      </Sheet>

      <PopoverMenu visible={menuOpen} onClose={() => setMenuOpen(false)} items={menuItems} />
    </SafeAreaView>
  );
}
