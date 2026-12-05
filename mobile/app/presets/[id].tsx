import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Keyboard, KeyboardAvoidingView, Pressable, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ExerciseForm } from "../../src/components/exercises/ExerciseForm";
import { ExercisePicker } from "../../src/components/exercises/ExercisePicker";
import { P } from "../../src/components/P";
import { HERO_BAR, PresetHero, useHeroCollapse } from "../../src/components/presets/PresetHero";
import { PresetEditForm } from "../../src/components/presets/PresetEditForm";
import { PopoverMenu, type PopoverMenuItem } from "../../src/components/ui/PopoverMenu";
import { RealButton } from "../../src/components/ui/RealButton";
import {
  cardSummary,
  OpenCardHeader,
  TemplateItemCard,
} from "../../src/components/templates/TemplateItemCard";
import { cardLift } from "../../src/components/ui/RealButton";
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
  canMove,
  group,
  moveAcross,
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
  // A card that opens scrolls up under the hero bar once its layout settles (see cardLayout)
  const scrollToCard = useRef<string | null>(null);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = (id: string) => {
    scrollToCard.current = id;
    setOpenIds([id]);
  };
  const toggleOpen = (id: string) => (openIds.includes(id) ? setOpenIds([]) : open(id));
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

  // The hero collapses into a slim bar as the list scrolls; the list leaves its full height free
  const insets = useSafeAreaInsets();
  const [heroHeight, setHeroHeight] = useState(0);
  const barHeight = insets.top + HERO_BAR;
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });
  const collapse = useHeroCollapse(scrollY, heroHeight, barHeight, reduceMotion);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();

  // The open card's place in the list, for its header that sticks under the hero bar
  const openBox = useSharedValue({ y: 0, height: 0 });
  const stickyHeight = useSharedValue(0);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!openIds.length) openBox.value = { y: 0, height: 0 };
  }, [openIds]);
  // Stuck while the card's own header is under the hero and some of its body is still below it
  useAnimatedReaction(
    () => {
      const { y, height } = openBox.value;
      const top = y - scrollY.value;
      return height > 0 && top < collapse.height.value && top + height > collapse.height.value + 60;
    },
    (now, before) => {
      if (now !== before) runOnJS(setStuck)(now);
    }
  );
  // Rides under the hero, and is pushed up and away as the card's end passes
  const stickyStyle = useAnimatedStyle(() => {
    const bottom = openBox.value.y + openBox.value.height - scrollY.value;
    return {
      top: collapse.height.value,
      transform: [{ translateY: Math.min(0, bottom - collapse.height.value - stickyHeight.value) }],
    };
  });
  const cardLayout = (id: string, y: number, height: number) => {
    if (openIds.includes(id)) openBox.value = { y, height };
    if (scrollToCard.current !== id) return;
    // The card closing above it moves it too: scroll once the layout stops changing
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      scrollToCard.current = null;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - barHeight - 8), animated: !reduceMotion });
    }, 80);
  };
  useEffect(
    () => () => {
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
    },
    []
  );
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
  const stuckItem = stuck && !supersetMode ? sorted.find(i => openIds.includes(i.id)) : undefined;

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
    open(row.id);
    reload();
  };

  // The picker's ✓: takes out the newest copy of the exercise, so an earlier one keeps its setup
  const removeLatest = async (exercise: SelectExercise) => {
    const latest = items.filter(i => i.exerciseId === exercise.id).at(-1);
    if (!latest) return;
    await removeTemplateItem(latest.id);
    reload();
  };

  const applyLayout = (changes: Parameters<typeof saveTemplateLayout>[0]) => {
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
      {/* Shrinks the list above the keyboard, so a focused field (e.g. rest) scrolls into view */}
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <Animated.ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerClassName="gap-3 px-5 pb-36"
          // The hero sits over the list's top
          contentContainerStyle={{ paddingTop: (heroHeight || barHeight) + 16 }}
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
              ...inSection.map(item => (
                <Animated.View
                  key={item.id}
                  {...motion}
                  onLayout={e =>
                    cardLayout(item.id, e.nativeEvent.layout.y, e.nativeEvent.layout.height)
                  }
                >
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
                    // At a section's edge an arrow carries it into the next section
                    onMove={d => applyLayout(moveAcross(items, item.id, d))}
                    onRemove={async () => {
                      await removeTemplateItem(item.id);
                      setSelected(s => s.filter(x => x !== item.id));
                      reload();
                    }}
                    canMoveUp={canMove(items, item.id, -1)}
                    canMoveDown={canMove(items, item.id, 1)}
                    bands={activeBands}
                    bandNames={bandNames}
                    onAddBands={() => setAddingBands(true)}
                  />
                </Animated.View>
              )),
            ];
          })}
          {addButton}
        </Animated.ScrollView>

        {/* The open card's header, pinned under the hero while its long body scrolls by */}
        {stuckItem && (
          <Animated.View
            pointerEvents="box-none"
            className="absolute left-5 right-5"
            style={[{ zIndex: 5 }, stickyStyle]}
            onLayout={e => (stickyHeight.value = e.nativeEvent.layout.height)}
          >
            <View
              className="justify-center pl-3 pr-2 min-h-[60px] rounded-[18px] bg-[#2c2c2b]"
              style={[cardLift, { borderWidth: 2, borderColor: "transparent" }]}
            >
              <OpenCardHeader
                name={byId.get(stuckItem.exerciseId)?.name ?? "Unknown exercise"}
                summary={cardSummary(stuckItem, byId.get(stuckItem.exerciseId), bandNames)}
                onDone={() => toggleOpen(stuckItem.id)}
                supersetGroup={stuckItem.supersetGroup}
              />
            </View>
          </Animated.View>
        )}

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

      <PresetHero
        title={preset?.title ?? "Template"}
        subtitle={`${items.length} ${items.length === 1 ? "exercise" : "exercises"}`}
        color={preset?.color ?? "#3a3a39"}
        onMenu={menuItems.length ? () => setMenuOpen(true) : undefined}
        collapse={collapse}
        expanded={heroHeight}
        onMeasure={setHeroHeight}
      />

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
