import { Icon, isControlIcon, type IconName } from "../../src/components/ui/Icon";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Keyboard, KeyboardAvoidingView, Pressable, View } from "react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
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
  type SharedValue,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ExerciseForm } from "../../src/components/exercises/ExerciseForm";
import { ExerciseSheet } from "../../src/components/exercises/ExerciseSheet";
import { RestBanner } from "../../src/components/workout/WorkoutHero";
import { ExercisePicker } from "../../src/components/exercises/ExercisePicker";
import { P } from "../../src/components/P";
import { HERO_BAR, PresetHero, useHeroCollapse } from "../../src/components/presets/PresetHero";
import { PresetEditForm } from "../../src/components/presets/PresetEditForm";
import {
  MENU_TINT,
  type MenuAnchor,
  PopoverMenu,
  type PopoverMenuItem,
} from "../../src/components/ui/PopoverMenu";
import { RealButton, type RealButtonVariant } from "../../src/components/ui/RealButton";
import { AskSheet } from "../../src/components/ui/AskSheet";
import { BulkEditSheet, RestForAllSheet } from "../../src/components/templates/BulkEditSheet";
import { type Toast, UNDO_MS, WorkoutToast } from "../../src/components/workout/WorkoutToast";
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
  insertTemplateItems,
  loadRoutineSetups,
  loadTemplate,
  loadTemplateCounts,
  removeTemplateItem,
  removeTemplateItems,
  restoreTemplateItems,
  saveTemplateLayout,
  updateTemplateItem,
  updateTemplateItems,
} from "../../src/db/templates";
import type {
  ExerciseKind,
  LoadStyle,
  Section,
  SelectEquipment,
  SelectExercise,
  SelectTemplateItem,
} from "../../src/db/types";
import {
  bulkPatch,
  takesRest,
  copySetup,
  type BulkChanges,
  type BulkFields,
} from "../../src/workout/bulkEdit";
import { KG_MAX } from "../../src/workout/plates";
import { setBandsText } from "../../src/workout/setBands";
import { createEquipment, loadEquipment } from "../../src/db/equipment";
import { EquipmentForm } from "../../src/components/equipment/EquipmentForm";
import {
  archivePreset,
  createPreset,
  duplicatePreset,
  loadPresets,
  updatePreset,
} from "../../src/db/presets";
import { NewPresetForm } from "../../src/components/calendar/addSheet/AllPresetsView";
import { copyItems } from "../../src/workout/copyItems";
import { isMobilityPreset } from "../../src/workout/mobilityRoutines";
import { PresetCopyCard } from "../../src/components/presets/PresetCopyCard";
import { StarterNote } from "../../src/components/presets/StarterNote";
import {
  clearGlutesStarterNote,
  glutesStarterNotePreset,
} from "../../src/settings/glutesStarterNote";
import { formatTarget } from "../../src/workout/formatTarget";
import { keepTargetHint, loadTargetHints } from "../../src/db/targetHints";
import { shortTarget, targetHintLine } from "../../src/workout/targetHint";
import { isRestPreset } from "../../src/utils/presets";
import { useSendPreset } from "../../src/share/useSendPreset";
import { lastEntry, loadHistory, startWorkoutNow } from "../../src/db/workoutSession";
import { applyAddedWeight, applyHarderStep, stepNotYet } from "../../src/db/stepSuggestions";
import { useGuardrails } from "../../src/hooks/useGuardrails";
import { guardedExerciseIds } from "../../src/workout/guardrails/guarded";
import { exerciseRegions } from "../../src/workout/guardrails/regions";
import { loadStepFor } from "../../src/workout/loadCard";
import { libraryLoadStep } from "../../src/db/seed/library";
import { stepSuggestion, type StepSuggestion } from "../../src/workout/progression";
import { stepTarget } from "../../src/workout/stepText";
import type { HistoryEntry } from "../../src/workout/types";
import { loadUsualTimes } from "../../src/db/sectionTimes";
import { formatDuration } from "../../src/workout/sectionTimes";
import { useEvent } from "../../src/hooks/EventContext";
import { SECTION_LABEL, SECTIONS } from "../../src/workout/labels";
import { SECTION_COLOR } from "../../src/components/workout/SectionTimesCard";
import { isWarmupName } from "../../src/workout/warmupRoutine";
import { SectionGuide, SlimAddRow } from "../../src/components/presets/SectionGuide";
import { HintMark } from "../../src/components/hints/CoachMark";
import { useHintScroll } from "../../src/components/hints/hintScroll";
import { useHint } from "../../src/components/hints/useHint";
import { isHintSeen, markHintSeen } from "../../src/settings/hintsSeen";
import { HINTS } from "../../src/workout/hints";
import { guideState } from "../../src/workout/guideState";
import { drillSeconds, rowKind } from "../../src/workout/timedRows";
import { Storage } from "expo-sqlite/kv-store";
import { isPrepBefore, PrepSuggestion, prepSuggestions } from "../../src/workout/prepExercises";
import { ReadyWarmupCard, ReadyWarmupInRow } from "../../src/components/warmups/ReadyWarmupCard";
import { ReadyWarmupSheet } from "../../src/components/warmups/ReadyWarmupSheet";
import { useGroupOverlapAsk } from "../../src/components/groups/useGroupOverlapAsk";
import {
  missingDrills,
  pickWarmup,
  readyWarmup,
  sheetStart,
  suggestReason,
  warmupFor,
  warmupMinutes,
  warmupsIn,
  warmupsInLine,
  type WarmupDrill,
} from "../../src/workout/readyWarmups";
import { slotBefore } from "../../src/workout/templateLayout";
import {
  addGroupToRoutines,
  createGroupFromRows,
  loadGroups,
  loadRoutineGroups,
  removeGroupFromRoutine,
  reorderGroupItems,
  restoreGroupSnapshot,
  snapshotGroup,
  updateRoutineRow,
  type GroupSnapshot,
} from "../../src/db/exerciseGroups";
import { canSaveAsGroup, groupChangeText } from "../../src/workout/groupSelection";
import { GROUP_PURPLE, GroupBlock } from "../../src/components/templates/GroupBlock";
import { NameSheet } from "../../src/components/groups/NameSheet";
import { startSetup } from "../../src/workout/addSetup";
import {
  canMove,
  canMoveBlock,
  group,
  loneAfterRemove,
  moveAcross,
  moveBlock,
  moveInGroup,
  moveToSection,
  nextPosition,
  sortLayout,
  supersetAction,
  ungroup,
} from "../../src/workout/templateLayout";

/** A timed row's card reads its exercise as time only (warm-up timer) */
const timedExercise = <T extends { kind: string }>(e: T | undefined, timed: boolean) =>
  e && timed ? { ...e, kind: "time" } : e;

const exercisesText = (n: number) => `${n} ${n === 1 ? "exercise" : "exercises"}`;

/** A section's rows split into runs: a group's consecutive rows share one, other rows are alone */
const runsOf = (rows: SelectTemplateItem[]) => {
  const out: SelectTemplateItem[][] = [];
  for (const row of rows) {
    const prev = out.at(-1);
    if (prev && row.groupId && prev[0].groupId === row.groupId) prev.push(row);
    else out.push([row]);
  }
  return out;
};

/** A group row's fields that belong to its group: a change to one reaches every routine with it */
const GROUP_FIELDS = [
  "exerciseId",
  "sets",
  "targetMin",
  "targetMax",
  "restSec",
  "note",
  "supersetGroup",
  "timed",
] as const;

/**
 * One of the select bar's five actions: an icon over a short label, a fifth of the row. `tint`
 * colours it in a colour no variant has (the group's purple), with white on it.
 */
const BarAction = ({
  icon,
  label,
  variant,
  tint,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  variant: RealButtonVariant;
  tint?: string;
  disabled: boolean;
  onPress: () => void;
}) => {
  const color = disabled
    ? "#8e8e93"
    : variant === "danger"
      ? "#ff6961"
      : variant === "primary" || tint
        ? "#FFFFFF"
        : "#E5E5E7";
  return (
    <RealButton
      variant={variant}
      color={disabled ? undefined : tint}
      className="flex-1"
      disabled={disabled}
      accessibilityLabel={label}
      onPress={onPress}
    >
      <View className="items-center gap-0.5">
        <Icon
          name={icon}
          size={18}
          color={
            variant === "neutral" && !tint && !disabled && !isControlIcon(icon) ? undefined : color
          }
        />
        <P
          className="text-[13px]"
          fontFamily={variant === "primary" ? "Rubik-SemiBold" : "Rubik-Medium"}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={{ color }}
        >
          {label}
        </P>
      </View>
    </RealButton>
  );
};

export default function TemplateEditorScreen() {
  const presetId = Number(useLocalSearchParams<{ id: string }>().id);
  const { presets, setPresets, reloadEvents, reloadWorkoutStatus } = useEvent();
  const preset = presets.find(p => p.id === presetId);

  const [items, setItems] = useState<SelectTemplateItem[]>([]);
  // The exercise groups with a copy here (spec 20): name and how many routines share each
  const [routineGroups, setRoutineGroups] = useState<ReturnType<typeof loadRoutineGroups>>(
    new Map()
  );
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  // The user's bands, for the cards' band chips
  const [bands, setBands] = useState<SelectEquipment[]>([]);
  const [addingBands, setAddingBands] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  // Select mode: cards show a select circle and a tap selects instead of opening
  const [selecting, setSelecting] = useState(false);
  // "Copy to…" from an open card: select mode with that card as the source, which can't be picked
  const [copySource, setCopySource] = useState<string | null>(null);
  const selectMode = selecting || copySource != null;
  // "Copy to…" on a card: every section ends in a "Copy here" slot for this row's copy
  const [placing, setPlacing] = useState<string | null>(null);
  // The Move / copy sheet's new-preset form, and each preset's exercise count for its cards
  const [newRoutine, setNewRoutine] = useState(false);
  const [counts, setCounts] = useState<Map<number, number>>(new Map());
  const endSelectMode = () => {
    setSelecting(false);
    setCopySource(null);
    setSelected([]);
  };
  // The bulk sheets; each open counts up so its form starts fresh
  const [bulkEditing, setBulkEditing] = useState(false);
  // The selection as the edit sheet opened, so the form stays put while the sheet slides away
  const [bulkItems, setBulkItems] = useState<SelectTemplateItem[]>([]);
  const [restForAll, setRestForAll] = useState(false);
  const [sheetOpens, setSheetOpens] = useState(0);
  const [movingSection, setMovingSection] = useState(false);
  const [askRemove, setAskRemove] = useState(false);
  // The name sheet of the select bar's Group button; each open counts up so it starts empty
  const [naming, setNaming] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
  // The exercise whose info page is open (a card's "About this exercise")
  const [infoFor, setInfoFor] = useState<SelectExercise | null>(null);
  // The id of the toast whose Undo still applies; any other edit ends it (see dismissUndo)
  const undoToast = useRef<number | null>(null);
  /** Any edit after a bulk change: Undo would put old rows back over it, so the toast goes. */
  const dismissUndo = () => {
    const id = undoToast.current;
    if (id == null) return;
    undoToast.current = null;
    setToast(t => (t?.id === id ? null : t));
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
  // The first-launch Glutes starter filled this workout, and its note isn't closed yet
  const [starterNote, setStarterNote] = useState(() => glutesStarterNotePreset() === presetId);
  const closeStarterNote = () => {
    clearGlutesStarterNote();
    setStarterNote(false);
  };
  const overlapAsk = useGroupOverlapAsk();
  /**
   * The section the picker adds to: from a section's own add button (Warm-up's, the guide's), else
   * the usual one
   */
  const [pickTo, setPickTo] = useState<Section | null>(null);
  // Closes the picker's open info or filter panel; set by the picker
  const pickerBack = useRef<(() => boolean) | null>(null);
  const formBack = useRef<(() => boolean) | null>(null);
  const [creatingName, setCreatingName] = useState<string | null>(null);
  // Guards a double tap: the first tap already created the session
  const starting = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // The group block whose ⋯ menu is open
  const [groupMenuFor, setGroupMenuFor] = useState<{ id: string; anchor: MenuAnchor } | null>(null);
  // The name and colour sheet
  const [editing, setEditing] = useState(false);
  const reduceMotion = useReducedMotion();

  // The hero collapses into a slim bar as the list scrolls; the list leaves its full height free
  const insets = useSafeAreaInsets();
  const [heroHeight, setHeroHeight] = useState(0);
  const barHeight = insets.top + HERO_BAR;
  const scrollY = useSharedValue(0);
  // The first Start (roadmap 9 ④): a coach mark on Start workout, once, on a preset with a Main
  // exercise. Not on Rest, or a mobility routine, whose Start opens the guided timer instead; not
  // while the picker is up (adding the first Main row from it makes the rest true)
  const startHintReady =
    !!preset &&
    !isRestPreset(preset) &&
    !isMobilityPreset(preset) &&
    !selectMode &&
    !placing &&
    !picking &&
    items.some(i => i.section === "main");
  // The hero sits over the list's top: content never goes under its full height, only under the
  // slim bar it collapses into
  const firstStart = useHint("firstStart", startHintReady, { top: barHeight });
  const { targetRef: firstStartRef, measure: measureFirstStart } = firstStart;
  // A scroll hides it (not seen); once the list rests with Start fully on screen, it comes back
  const {
    moving: hintMoving,
    endDrag: hintEndDrag,
    settled: hintSettled,
  } = useHintScroll(firstStart);
  const onScroll = useAnimatedScrollHandler({
    onScroll: e => {
      scrollY.value = e.contentOffset.y;
    },
    onBeginDrag: () => runOnJS(hintMoving)(),
    onEndDrag: () => runOnJS(hintEndDrag)(),
    onMomentumBegin: () => runOnJS(hintMoving)(),
    onMomentumEnd: () => runOnJS(hintSettled)(),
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
  // A card in a group block knows only its place in the block, so the block's own y is added
  const blockTops = useRef(new Map<string, number>());
  const blockCards = useRef(new Map<string, { groupId: string; y: number; height: number }>());
  const blockCardLayout = (id: string, groupId: string, y: number, height: number) => {
    blockCards.current.set(id, { groupId, y, height });
    const top = blockTops.current.get(groupId);
    if (top != null) cardLayout(id, top + y, height);
  };
  const blockLayout = (groupId: string, top: number) => {
    blockTops.current.set(groupId, top);
    for (const [id, c] of blockCards.current)
      if (c.groupId === groupId) cardLayout(id, top + c.y, c.height);
  };
  useEffect(
    () => () => {
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
    },
    []
  );
  // Android's back ends select mode, or a copy, instead of leaving the routine
  useEffect(() => {
    if (!selectMode && !placing) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      endSelectMode();
      setPlacing(null);
      return true;
    });
    return () => sub.remove();
  }, [selectMode, placing]);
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
  const reload = useCallback(async () => {
    setItems(await loadTemplate(presetId));
    setRoutineGroups(loadRoutineGroups(presetId));
  }, [presetId]);
  const reloadExercises = useCallback(async () => setExercises(await loadExercises()), []);
  /** How long this routine usually takes, from its last five workouts' section times */
  const [estimateMs, setEstimateMs] = useState<number | null>(null);
  useEffect(() => {
    reload();
    reloadExercises();
    loadEquipment().then(setBands);
    loadUsualTimes(presetId)
      .then(u => setEstimateMs(u.totalMs))
      .catch(e => console.warn("Routine: estimated length failed to load", e));
  }, [reload, reloadExercises, presetId]);

  const byId = useMemo(() => new Map(exercises.map(e => [e.id, e])), [exercises]);
  const activeBands = useMemo(() => bands.filter(b => !b.archived), [bands]);
  const bandNames = useMemo(() => new Map(bands.map(b => [b.id, b.name])), [bands]);
  const sorted = sortLayout(items);
  const stuckItem = stuck && !selectMode ? sorted.find(i => openIds.includes(i.id)) : undefined;

  /** `bands`: equipment ids every set plans, from a search like "banded pull up" */
  const add = async (exercise: SelectExercise, bandIds?: string[]) => {
    dismissUndo();
    // A Warm-up routine fills its Warm-up section
    const section = pickTo ?? (preset && isWarmupName(preset.title) ? "warmup" : "main");
    const row = await addTemplateItem({
      presetId,
      exerciseId: exercise.id,
      section,
      position: nextPosition(items, section),
      supersetGroup: null,
      note: null,
      timed: false,
      // Its setup from another routine, or from last time, so nothing is typed twice
      ...startSetup({
        kind: exercise.kind as ExerciseKind,
        presetId,
        section,
        routines: loadRoutineSetups(exercise.id),
        last: await lastEntry(exercise.id, presetId),
      }),
      ...(bandIds?.length ? { bands: setBandsText([bandIds]) } : {}),
    });
    open(row.id);
    reload();
  };

  // Warm-ups for one exercise the user waved away, per routine
  const hiddenKey = `prepHidden:${presetId}`;
  const [hiddenPreps, setHiddenPreps] = useState<string[]>(() => {
    try {
      return JSON.parse(Storage.getItemSync(hiddenKey) ?? "[]");
    } catch {
      return [];
    }
  });
  const hidePrep = (exerciseId: string) => {
    const next = [...hiddenPreps, exerciseId];
    setHiddenPreps(next);
    try {
      Storage.setItemSync(hiddenKey, JSON.stringify(next));
    } catch {}
  };
  // Right before the exercise it warms up, with its setup, and no rest so the exercise follows
  const addPrep = async (s: PrepSuggestion) => {
    const prep = byId.get(s.prepId);
    const slot = slotBefore(items, s.itemId);
    if (!prep || !slot) return;
    const setup = startSetup({
      kind: prep.kind as ExerciseKind,
      presetId,
      section: slot.section,
      routines: loadRoutineSetups(prep.id),
      last: await lastEntry(prep.id, presetId),
    });
    let added: string[] = [];
    withUndo(
      `${prep.name} added before ${byId.get(s.exerciseId)?.name ?? "it"}`,
      1,
      slot.shifts.map(c => c.id),
      () => {
        saveTemplateLayout(slot.shifts);
        added = insertTemplateItems([
          {
            presetId,
            exerciseId: prep.id,
            section: slot.section,
            position: slot.position,
            supersetGroup: null,
            note: null,
            timed: false,
            ...setup,
            restSec: null,
          },
        ]);
        return added;
      }
    );
    if (added[0]) open(added[0]);
  };

  // The ready warm-up that fits this routine's exercises (roadmap 13), hidden per routine by ✕
  const readyHiddenKey = `readyWarmupHidden:${presetId}`;
  const [readyHidden, setReadyHidden] = useState(() => {
    try {
      return Storage.getItemSync(readyHiddenKey) === "1";
    } catch {
      return false;
    }
  });
  const hideReady = () => {
    setReadyHidden(true);
    try {
      Storage.setItemSync(readyHiddenKey, "1");
    } catch {}
  };
  const [readySheet, setReadySheet] = useState(false);
  const matchItems = items.flatMap(i => {
    const e = byId.get(i.exerciseId);
    return e ? [{ name: e.name, pattern: e.pattern, section: i.section }] : [];
  });
  const readyKey = pickWarmup(matchItems);
  const ready = readyWarmup(readyKey, byId);
  const readyMissing = missingDrills(
    ready,
    items.map(i => i.exerciseId)
  );
  // Ready warm-ups already in Warm-up: once one is, the card gives way to a status row and the
  // auto-pick's missing drills aren't offered again
  const readyIn = warmupsIn(
    items.filter(i => i.section === "warmup").map(i => i.exerciseId),
    byId
  );
  // A mobility routine is its own warm-up: no ready warm-up offered for it
  const canSuggest =
    !isMobilityPreset(preset) && !readyHidden && matchItems.some(i => i.section !== "warmup");
  // Once the routine has exercises to warm up for, until a warm-up is in or it's hidden
  const showReady = canSuggest && !readyIn.length && readyMissing.length > 0;
  const showReadyIn = canSuggest && readyIn.length > 0;

  // At the start of Warm-up, before the routine's own warm-up exercises: one set each and no
  // rest, with Undo (which also moves those back). For a ready warm-up's drills
  const addReady = (title: string, drills: WarmupDrill[]) => {
    if (!drills.length) return;
    dismissUndo();
    const warmup = items.filter(i => i.section === "warmup");
    const drillSecondsOf = (drill: WarmupDrill) => {
      const exercise = byId.get(drill.exerciseId);
      return drillSeconds(drill.target, exercise?.kind ?? "reps", exercise?.perSide);
    };
    withUndo(`${title} added`, drills.length, idsOf(warmup), () => {
      updateTemplateItems(
        warmup.map(i => ({ id: i.id, changes: { position: i.position + drills.length } }))
      );
      return insertTemplateItems(
        drills.map((drill, i) => ({
          presetId,
          exerciseId: drill.exerciseId,
          section: "warmup",
          position: i,
          supersetGroup: null,
          sets: 1,
          targetMin: drillSecondsOf(drill),
          targetMax: drillSecondsOf(drill),
          restSec: null,
          note: null,
          loadKg: null,
          setLoadsKg: null,
          bands: null,
          timed: true,
        }))
      );
    });
  };

  // The picker's ✓: takes out the newest copy of the exercise, so an earlier one keeps its setup
  const removeLatest = async (exercise: SelectExercise) => {
    // A group's copy would come back at the next sync, so only plain rows go
    const latest = items.filter(i => i.exerciseId === exercise.id && !i.groupId).at(-1);
    if (!latest) return;
    dismissUndo();
    await removeTemplateItem(latest.id);
    reload();
  };

  const applyLayout = (changes: Parameters<typeof saveTemplateLayout>[0]) => {
    if (!changes.length) return;
    dismissUndo();
    saveTemplateLayout(changes);
    endSelectMode();
    reload();
  };

  const kindOf = (item: SelectTemplateItem) =>
    rowKind(byId.get(item.exerciseId)?.kind ?? "reps", item.timed);
  const kgMaxOf = (item: SelectTemplateItem) =>
    KG_MAX[(byId.get(item.exerciseId)?.loadStyle ?? "bodyweight") as LoadStyle];
  const selectedItems = sorted.filter(i => selected.includes(i.id));
  const sourceItem = copySource ? items.find(i => i.id === copySource) : undefined;
  // What a sets/reps copy gives, e.g. "4 × 5–8 · rest 2 min" (kg and bands stay)
  const sourceTarget = sourceItem
    ? formatTarget(
        kindOf(sourceItem),
        sourceItem.sets,
        sourceItem.targetMin,
        sourceItem.targetMax,
        sourceItem.restSec
      )
    : "";
  const sourceName = sourceItem
    ? (byId.get(sourceItem.exerciseId)?.name ?? "this exercise")
    : "this exercise";

  /**
   * Runs a bulk change, ends select mode and offers Undo, which puts back only the rows the change
   * touched (`ids`: written, moved or removed), as they were. `count` is how many exercises the
   * user changed, for the wording. Any other edit ends the Undo.
   */
  const withUndo = (title: string, count: number, ids: string[], run: () => string[] | void) => {
    const snapshot = items.filter(i => ids.includes(i.id));
    // Rows the change added (a copy), which Undo takes out again
    const added = run() ?? [];
    endSelectMode();
    reload();
    const id = toastId.current++;
    undoToast.current = id;
    setToast({
      id,
      title,
      detail: count > 1 ? "Tap Undo to put them back" : "Tap Undo to put it back",
      ms: UNDO_MS,
      action: {
        label: "Undo",
        onPress: () => {
          if (undoToast.current !== id) return;
          undoToast.current = null;
          removeTemplateItems(added);
          restoreTemplateItems(snapshot);
          reload();
          setToast({ id: toastId.current++, title: "Undone", detail: "Back as it was" });
        },
      },
    });
  };
  const idsOf = (list: SelectTemplateItem[]) => list.map(i => i.id);
  // Group rows are changed one at a time (through their group), never in bulk
  const writeEach = (list: SelectTemplateItem[], patch: (i: SelectTemplateItem) => BulkChanges) =>
    updateTemplateItems(list.filter(i => !i.groupId).map(i => ({ id: i.id, changes: patch(i) })));

  const applyBulk = (fields: BulkFields) => {
    const list = bulkItems;
    setBulkEditing(false);
    withUndo(`${exercisesText(list.length)} updated`, list.length, idsOf(list), () =>
      writeEach(list, i => bulkPatch(i, kindOf(i), fields, kgMaxOf(i)))
    );
  };
  const copyTo = () => {
    const source = sourceItem;
    if (!source) return;
    const list = selectedItems.filter(i => i.id !== source.id);
    withUndo(`${exercisesText(list.length)} updated`, list.length, idsOf(list), () =>
      writeEach(list, i => copySetup(source, kindOf(source), i, kindOf(i)))
    );
  };
  // A second copy of the card's exercise, with its setup, at the end of the tapped section
  const placingItem = placing ? items.find(i => i.id === placing) : undefined;
  const copyToSection = (section: Section) => {
    const item = placingItem;
    setPlacing(null);
    if (!item) return;
    const name = byId.get(item.exerciseId)?.name ?? "Exercise";
    let added: string[] = [];
    withUndo(`${name} copied to ${SECTION_LABEL[section]}`, 1, [], () => {
      added = insertTemplateItems(copyItems([item], items, presetId, section));
      return added;
    });
    // Opened, so it scrolls into view
    if (added[0]) open(added[0]);
  };
  // The selection, with its setup, notes and whole supersets, into another routine
  const copyToRoutine = async (target: { id: number; title: string }, openAfter: boolean) => {
    const list = selectedItems;
    setMovingSection(false);
    setNewRoutine(false);
    insertTemplateItems(copyItems(list, await loadTemplate(target.id), target.id));
    endSelectMode();
    if (openAfter) return router.push(`/presets/${target.id}`);
    setToast({
      id: toastId.current++,
      title: `${exercisesText(list.length)} copied to ${target.title}`,
      detail: "Their sets, reps, kg and notes came along",
      action: { label: "Open", onPress: () => router.push(`/presets/${target.id}`) },
    });
  };
  const toastView = toast && (
    <WorkoutToast
      key={toast.id}
      toast={toast}
      onDone={() => setToast(t => (t?.id === toast.id ? null : t))}
    />
  );
  // Read at each open, so a group made on the library's side is there
  const pickerGroups = useMemo(() => (picking ? loadGroups() : undefined), [picking]);
  /** The picker's Groups side (spec 20): the group's block goes in this routine as one unit */
  const pickGroup = async (groupId: string) => {
    const name = loadGroups().find(g => g.id === groupId)?.name ?? "Group";
    // The routine already has some of its exercises: join the group, or keep both
    const choice = await overlapAsk.ask(groupId, [presetId]);
    if (!choice) return;
    if (!addGroupToRoutines(groupId, [presetId], choice).length) {
      setToast({
        id: toastId.current++,
        title: routineGroups.has(groupId) ? "Already in this routine" : `${name} is empty`,
        detail: routineGroups.has(groupId)
          ? "A group goes in a routine once"
          : "Add exercises to it on its page first",
      });
      return;
    }
    setPicking(false);
    setPickTo(null);
    await reload();
    setToast({
      id: toastId.current++,
      title: `${name} added`,
      detail: "Edits to it change every routine it's in",
    });
  };
  const otherRoutines = presets.filter(p => !p.archived && p.id !== presetId && !isRestPreset(p));
  const moveSelected = (section: Section) => {
    const ids = selected;
    setMovingSection(false);
    // Moved rows and any superset partner it leaves alone
    const changes = moveToSection(items, ids, section);
    withUndo(
      `${exercisesText(ids.length)} moved to ${SECTION_LABEL[section]}`,
      ids.length,
      changes.map(c => c.id),
      () => saveTemplateLayout(changes)
    );
  };
  // A superset can move cards and end an old superset, so Undo puts every touched row back
  const supersetSelected = () => {
    const changes = group(items, selected);
    if (!changes.length) return;
    const letter = changes.find(c => selected.includes(c.id))?.supersetGroup;
    withUndo(
      `Superset ${letter} made`,
      selected.length,
      changes.map(c => c.id),
      () => saveTemplateLayout(changes)
    );
  };
  // Undo gives the supersets their letters back
  const splitSelected = (groups: string[]) => {
    const changes = groups.flatMap(g => ungroup(items, g));
    if (!changes.length) return;
    withUndo(
      groups.length > 1 ? `Supersets ${groups.join(" and ")} split` : `Superset ${groups[0]} split`,
      changes.length,
      changes.map(c => c.id),
      () => saveTemplateLayout(changes)
    );
  };
  const removeSelected = () => {
    const ids = selected;
    setAskRemove(false);
    setOpenIds(o => o.filter(id => !ids.includes(id)));
    // A partner left alone loses its superset letter, so Undo puts that row back too
    const touched = [...ids, ...loneAfterRemove(items, ids)];
    withUndo(`${exercisesText(ids.length)} removed`, ids.length, touched, () =>
      removeTemplateItems(ids)
    );
  };
  // One card's Remove (swiped or in the open card): gone at once, with Undo instead of a question
  const removeOne = (item: SelectTemplateItem) => {
    setOpenIds(o => o.filter(id => id !== item.id));
    setSelected(s => s.filter(x => x !== item.id));
    const touched = [item.id, ...loneAfterRemove(items, [item.id])];
    withUndo(`${byId.get(item.exerciseId)?.name ?? "Exercise"} removed`, 1, touched, () =>
      removeTemplateItems([item.id])
    );
  };
  const plainItems = items.filter(i => !i.groupId);
  const resting = plainItems.filter(i => takesRest(i.section, kindOf(i)));
  // "Band pull-apart, Face pull · Accessory": the name sheet's line under its title
  const groupSubtitle = [
    selectedItems.map(i => byId.get(i.exerciseId)?.name ?? "Exercise").join(", "),
    selectedItems[0] && SECTION_LABEL[selectedItems[0].section as Section],
  ]
    .filter(Boolean)
    .join(" · ");
  // The selected rows, in their order, become a new group and its first block, where they were
  const saveAsGroup = (name: string) => {
    const ids = idsOf(selectedItems);
    setNaming(false);
    dismissUndo();
    try {
      createGroupFromRows(name, ids);
    } catch (e) {
      // e.g. a superset only half selected, which the bar's check doesn't catch
      setToast({
        id: toastId.current++,
        title: "Couldn't make the group",
        detail: e instanceof Error ? e.message : String(e),
      });
      return;
    }
    endSelectMode();
    reload();
  };
  // Takes the group's block out of this routine only. Its removal renumbers the rest of the
  // section, so Undo puts back every row of that section, not just the block
  const removeGroup = (groupId: string) => {
    const block = items.filter(i => i.groupId === groupId);
    if (!block.length) return;
    const section = block[0].section;
    setOpenIds(o => o.filter(id => !block.some(i => i.id === id)));
    withUndo(
      `${routineGroups.get(groupId)?.name ?? "Group"} removed`,
      1,
      idsOf(items.filter(i => i.section === section)),
      () => removeGroupFromRoutine(groupId, presetId)
    );
  };
  const applyRestForAll = (restSec: number | null) => {
    setRestForAll(false);
    withUndo(`${exercisesText(resting.length)} updated`, resting.length, idsOf(resting), () =>
      writeEach(resting, () => ({ restSec }))
    );
  };

  /**
   * After a group edit: says it changed every routine with the group, with an Undo that puts all
   * of them back. Wired into undoToast, so the next edit ends it like any other Undo.
   */
  const groupToast = (groupId: string, snapshot: GroupSnapshot) => {
    const g = routineGroups.get(groupId);
    const id = toastId.current++;
    undoToast.current = id;
    setToast({
      id,
      title: g ? groupChangeText(g.name, g.routineCount) : "Changes the group",
      detail: "Tap Undo to put it back",
      ms: UNDO_MS,
      action: {
        label: "Undo",
        onPress: () => {
          if (undoToast.current !== id) return;
          undoToast.current = null;
          restoreGroupSnapshot(snapshot);
          reload();
          setToast({ id: toastId.current++, title: "Undone", detail: "Back as it was" });
        },
      },
    });
  };

  // A group row's arrows reorder its group, in every routine that has it
  const moveGroupRow = (item: SelectTemplateItem, direction: -1 | 1) => {
    const ids = moveInGroup(items, item.id, direction);
    if (!item.groupId || !ids) return;
    dismissUndo();
    const byRow = new Map(items.map(i => [i.id, i]));
    const snapshot = snapshotGroup(item.groupId);
    reorderGroupItems(
      item.groupId,
      ids.map(id => byRow.get(id)!.groupItemId!)
    );
    reload();
    groupToast(item.groupId, snapshot);
  };

  /** A group row's change: its planning fields go to the group; kg and bands stay on this row. */
  const changeGroupRow = (
    item: SelectTemplateItem & { groupId: string },
    changes: Parameters<typeof updateTemplateItem>[1]
  ) => {
    // The section belongs to the group (the open card hides its tabs)
    const { section: _section, position: _position, ...rest } = changes;
    if (!Object.keys(rest).length) return;
    const planning = GROUP_FIELDS.some(
      k => k in rest && rest[k as keyof typeof rest] !== item[k as keyof SelectTemplateItem]
    );
    const snapshot = planning ? snapshotGroup(item.groupId) : null;
    setItems(all => all.map(i => (i.id === item.id ? { ...i, ...rest } : i)));
    updateRoutineRow(item.id, rest);
    reload();
    if (snapshot) groupToast(item.groupId, snapshot);
  };

  // A section change puts the item at the end of its new section
  const change = async (
    item: SelectTemplateItem,
    changes: Parameters<typeof updateTemplateItem>[1]
  ) => {
    dismissUndo();
    if (item.groupId) return changeGroupRow({ ...item, groupId: item.groupId }, changes);
    const moved = changes.section && changes.section !== item.section;
    const update = moved
      ? { ...changes, position: nextPosition(items, changes.section!) }
      : changes;
    // Show the change at once; the save and reload follow
    setItems(all => all.map(i => (i.id === item.id ? { ...i, ...update } : i)));
    await updateTemplateItem(item.id, update);
    reload();
  };

  /** Items another routine changed the target of more recently (workout/targetHint); read with each reload */
  const targetHints = useMemo(
    () => new Map(loadTargetHints(presetId).map(t => [t.itemId, t.hint])),
    // items is the trigger: it changes on every reload
    [items, presetId]
  );
  const targetHintFor = (item: SelectTemplateItem) => {
    const hint = targetHints.get(item.id);
    if (!hint) return undefined;
    // A timed row (warm-up timer) plans seconds whatever its exercise's kind
    const kind = kindOf(item);
    return {
      text: targetHintLine(kind, hint),
      use: `Use ${shortTarget(kind, hint.targetMin, hint.targetMax)}`,
      onUse: () => change(item, { targetMin: hint.targetMin, targetMax: hint.targetMax }),
      onDismiss: () => {
        keepTargetHint(item.id, hint);
        reload();
      },
    };
  };

  // Progression suggestions (spec 22): each exercise's history, read when the screen shows, so a
  // workout just finished counts
  const historyKey = [...new Set(items.map(i => i.exerciseId))].sort().join(",");
  const [historyByEx, setHistoryByEx] = useState<Map<string, HistoryEntry[]>>(new Map());
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadHistory(historyKey ? historyKey.split(",") : [], "").then(h => live && setHistoryByEx(h));
      return () => {
        live = false;
      };
    }, [historyKey])
  );
  // An open guardrail warning hides a suggestion for what it covers, as on the workout card
  const guardrails = useGuardrails();
  const guarded = useMemo(() => {
    const data = guardrails.data;
    if (!data) return null;
    return guardedExerciseIds(
      data.watched,
      data.actions,
      items.flatMap(i => {
        const e = byId.get(i.exerciseId);
        return e
          ? [
              {
                exerciseId: i.exerciseId,
                pattern: e.pattern,
                section: i.section,
                regions: exerciseRegions(e),
              },
            ]
          : [];
      }),
      new Date()
    );
  }, [guardrails.data, items, byId]);
  /** Per routine row: its suggestion; only the first row of an exercise in a section has one */
  const suggestions = useMemo(() => {
    const out = new Map<string, StepSuggestion<SelectExercise>>();
    // Waits for the warnings, so a guarded suggestion never flashes in
    if (!guarded) return out;
    const seen = new Set<string>();
    for (const item of [...items].sort((a, b) => a.position - b.position)) {
      const key = `${item.section}:${item.exerciseId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const exercise = byId.get(item.exerciseId);
      // A warm-up row and a timed row (the warm-up timer's seconds) plan no progression
      if (!exercise || item.timed || item.section === "warmup") continue;
      const s = stepSuggestion({
        exercise,
        all: exercises,
        history: historyByEx.get(item.exerciseId) ?? [],
        presetId,
        loadStepKg: loadStepFor(exercise.loadStepKg, libraryLoadStep(exercise.id)),
        stepSeenAt: item.stepSeenAt,
        blocked: guarded.has(item.exerciseId),
        planned: { loadKg: item.loadKg, setLoadsKg: item.setLoadsKg, bands: item.bands },
      });
      if (s) out.set(item.id, s);
    }
    return out;
  }, [items, byId, exercises, historyByEx, guarded, presetId]);
  // Use on a suggestion with several ladders: which step
  const [stepMenuFor, setStepMenuFor] = useState<SelectTemplateItem | null>(null);
  const takeStep = async (item: SelectTemplateItem, to?: SelectExercise) => {
    const s = suggestions.get(item.id);
    if (!s) return;
    if (s.kind === "step" && !to && s.steps.length > 1) return setStepMenuFor(item);
    dismissUndo();
    const routine = { presetId, exerciseId: item.exerciseId, section: item.section };
    // A group row's exercise is the group's: Undo puts every routine with it back
    const snapshot = s.kind === "step" && item.groupId ? snapshotGroup(item.groupId) : null;
    if (s.kind === "weight") applyAddedWeight(routine, s.kg);
    else applyHarderStep(routine, (to ?? s.steps[0]).id);
    await reload();
    if (snapshot && item.groupId) return groupToast(item.groupId, snapshot);
    setToast({
      id: toastId.current++,
      title: s.kind === "weight" ? `Now plans +${s.kg} kg` : `Now ${(to ?? s.steps[0]).name}`,
      detail: "Its sets, targets and rest stay as they were",
    });
  };
  const stepHintFor = (item: SelectTemplateItem) => {
    const s = suggestions.get(item.id);
    if (!s) return undefined;
    return {
      text: `Ready for ${stepTarget(s)}`,
      onUse: () => takeStep(item),
      onNotYet: () => {
        stepNotYet({ presetId, exerciseId: item.exerciseId, section: item.section }, s.seenAt);
        reload();
      },
    };
  };

  const superset = supersetAction(items, selected);
  const [askArchive, setAskArchive] = useState(false);
  const sender = useSendPreset(({ title, detail, retry }) =>
    setToast({ id: toastId.current++, title, detail, action: { label: "Retry", onPress: retry } })
  );

  const archive = async () => {
    if (!preset) return;
    setAskArchive(false);
    await archivePreset(preset.id);
    setPresets(all =>
      all.map(p => (p.id === preset.id ? { ...p, archived: true, pinned: false, position: 0 } : p))
    );
    router.back();
  };

  const saveEdit = async (title: string, color: string, emoji: string | null) => {
    if (!preset) return;
    await updatePreset(preset.id, { title, color, emoji });
    setPresets(all => all.map(p => (p.id === preset.id ? { ...p, title, color, emoji } : p)));
    // Its calendar events were recoloured too
    reloadEvents();
    setEditing(false);
  };

  const menuItems: PopoverMenuItem[] = [];
  if (preset && !preset.archived)
    menuItems.push({
      key: "edit",
      label: isRestPreset(preset) ? "Edit colour" : "Edit name and colour",
      icon: "palette",
      tint: MENU_TINT.pink,
      onPress: () => setEditing(true),
    });
  if (resting.length)
    menuItems.push({
      key: "rest",
      label: "Rest for all exercises",
      icon: "timer",
      tint: MENU_TINT.blue,
      onPress: () => {
        setSheetOpens(n => n + 1);
        setRestForAll(true);
      },
    });
  // Rest is built in: everyone has it already
  if (preset && !preset.archived && !isRestPreset(preset))
    menuItems.push({
      key: "send",
      label: "Send to someone",
      icon: "send",
      tint: MENU_TINT.green,
      onPress: () => sender.send(preset),
    });
  if (preset && !preset.archived && !isRestPreset(preset))
    menuItems.push({
      key: "duplicate",
      label: "Duplicate preset",
      icon: "copy",
      tint: MENU_TINT.purple,
      onPress: async () => {
        // All presets, archived too, so the new id never reuses an archived one
        const copy = await duplicatePreset(presets, preset);
        setPresets(await loadPresets());
        router.push(`/presets/${copy.id}`);
      },
    });
  // Rest is built in and can't be archived
  if (preset && !preset.archived && !isRestPreset(preset))
    menuItems.push({
      key: "archive",
      label: "Archive preset",
      icon: "archive",
      tint: MENU_TINT.red,
      destructive: true,
      onPress: () => setAskArchive(true),
    });

  // Not in select mode or while placing a copy; a Warm-up routine's own Add already fills Warm-up
  const canAddWarmup =
    !selectMode && !placingItem && sorted.length > 0 && !!preset && !isWarmupName(preset.title);
  // The first workout guide (roadmap 9 ④): section cards on an empty preset, then slim add rows in
  // its empty sections until the firstStart hint is seen (closed, or Start workout tapped)
  const guide = guideState(preset, items, isHintSeen("firstStart"));
  const pickFor = (section: Section) => {
    setPickTo(section);
    setPicking(true);
  };
  const prepAt = new Map(
    (selectMode || placingItem ? [] : prepSuggestions(items, hiddenPreps))
      .filter(p => byId.has(p.prepId))
      .map(p => [p.itemId, p])
  );

  const addButton = (
    <Animated.View key="add" {...motion} style={{ paddingTop: 8 }}>
      <RealButton
        variant={sorted.length ? "neutral" : "primary"}
        icon="add"
        title="Add exercise"
        onPress={() => {
          setPickTo(null);
          setPicking(true);
        }}
      />
    </Animated.View>
  );

  const prepRowFor = (item: SelectTemplateItem) =>
    prepAt.has(item.id)
      ? [
          <Animated.View key={`prep-${item.id}`} {...motion}>
            <PrepRow
              prepName={byId.get(prepAt.get(item.id)!.prepId)?.name ?? "Warm-up"}
              forName={byId.get(item.exerciseId)?.name ?? "it"}
              onAdd={() => addPrep(prepAt.get(item.id)!)}
              onHide={() => hidePrep(item.exerciseId)}
            />
          </Animated.View>,
        ]
      : [];

  const itemCard = (item: SelectTemplateItem) => (
    <Animated.View
      key={item.id}
      {...motion}
      onLayout={e => {
        const { y, height } = e.nativeEvent.layout;
        if (item.groupId) blockCardLayout(item.id, item.groupId, y, height);
        else {
          // A row that left its group (the group was deleted) no longer adds a block's y
          blockCards.current.delete(item.id);
          cardLayout(item.id, y, height);
        }
      }}
    >
      <ReanimatedSwipeable
        {...SWIPE}
        enabled={!selectMode && !placing && !item.groupId}
        renderRightActions={progress => (
          <RemoveAction progress={progress} onPress={() => removeOne(item)} />
        )}
      >
        <TemplateItemCard
          item={item}
          exercise={timedExercise(byId.get(item.exerciseId), item.timed)}
          selected={selected.includes(item.id)}
          selecting={selectMode}
          selectable={item.id !== copySource && !item.groupId}
          open={!selectMode && openIds.includes(item.id)}
          onToggleOpen={() => toggleOpen(item.id)}
          onToggleSelect={() =>
            setSelected(s => (s.includes(item.id) ? s.filter(x => x !== item.id) : [...s, item.id]))
          }
          onChange={c => change(item, c)}
          // At a section's edge an arrow carries it into the next section; a group
          // row's arrows stay inside its group
          onMove={d =>
            item.groupId ? moveGroupRow(item, d) : applyLayout(moveAcross(items, item.id, d))
          }
          onRemove={() => removeOne(item)}
          onCopy={() => {
            setOpenIds([]);
            setPlacing(item.id);
          }}
          canMoveUp={
            item.groupId ? moveInGroup(items, item.id, -1) !== null : canMove(items, item.id, -1)
          }
          canMoveDown={
            item.groupId ? moveInGroup(items, item.id, 1) !== null : canMove(items, item.id, 1)
          }
          groupRow={!!item.groupId}
          bands={activeBands}
          bandNames={bandNames}
          onAddBands={() => setAddingBands(true)}
          prep={isPrepBefore(items, item.id)}
          targetHint={targetHintFor(item)}
          stepHint={stepHintFor(item)}
          onInfo={() => {
            const e = byId.get(item.exerciseId);
            if (e) setInfoFor(e);
          }}
        />
      </ReanimatedSwipeable>
    </Animated.View>
  );

  // A group's rows sit in one framed block; a warm-up suggested for one of them goes before it
  const groupBlock = (run: SelectTemplateItem[], groupId: string) => {
    const g = routineGroups.get(groupId);
    return [
      ...run.flatMap(prepRowFor),
      <Animated.View
        key={`group-${groupId}`}
        {...motion}
        onLayout={e => blockLayout(groupId, e.nativeEvent.layout.y)}
      >
        <GroupBlock
          name={g?.name ?? "Group"}
          routineCount={g?.routineCount ?? 1}
          canMoveUp={canMoveBlock(items, groupId, -1)}
          canMoveDown={canMoveBlock(items, groupId, 1)}
          onMove={d => applyLayout(moveBlock(items, groupId, d))}
          onMenu={anchor => setGroupMenuFor({ id: groupId, anchor })}
        >
          {run.map(itemCard)}
        </GroupBlock>
      </Animated.View>,
    ];
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["bottom"]}>
      {/* Shrinks the list above the keyboard, so a focused field (e.g. rest) scrolls into view */}
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <Animated.ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerClassName={`gap-3 px-5 ${selectMode || placingItem ? "pb-36" : "pb-10"}`}
          // The hero sits over the list's top
          contentContainerStyle={{ paddingTop: (heroHeight || barHeight) + 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {starterNote && <StarterNote onClose={closeStarterNote} />}
          {sorted.length >= 2 && (
            <View className="flex-row justify-end">
              <RealButton
                variant={selectMode ? "primary" : "neutral"}
                size="pillSm"
                icon={selectMode ? "close" : "select"}
                title={selectMode ? "Cancel" : "Select"}
                onPress={() => (selectMode ? endSelectMode() : setSelecting(true))}
              />
            </View>
          )}
          {sorted.length === 0 &&
            (guide === "cards" ? (
              <Animated.View {...motion}>
                <SectionGuide onAdd={pickFor} />
              </Animated.View>
            ) : (
              // Rest, mobility routines and a Warm-up routine keep the plain line
              <P className="text-center text-[#a1a1a6]">
                No exercises yet. Without exercises this preset stays a plain calendar event.
              </P>
            ))}
          {/* One flat list of headers and cards, not a container per section: a card that changes
            section keeps its place in the tree, so it glides over and its picker slides with it */}
          {SECTIONS.flatMap(section => {
            const inSection = sorted.filter(i => i.section === section);
            const addWarmup = section === "warmup" && canAddWarmup;
            // While the guide runs, an empty Main or Accessory shows a slim add row (Warm-up keeps its
            // own button and ready warm-up); not in select mode or while placing a copy
            const slimSection =
              guide === "slim" &&
              section !== "warmup" &&
              !inSection.length &&
              !selectMode &&
              !placingItem
                ? section
                : null;
            // While placing a copy, an empty section shows too, for its slot; Warm-up for its button
            if (!inSection.length && !placingItem && !addWarmup && !slimSection) return [];
            // Group rows can't be picked: their sets, targets and order belong to the group
            const pickable = inSection
              .filter(i => i.id !== copySource && !i.groupId)
              .map(i => i.id);
            const all = pickable.length > 0 && pickable.every(id => selected.includes(id));
            return [
              <Animated.View
                key={`header-${section}`}
                {...motion}
                className="flex-row items-center gap-2 pt-3"
              >
                {/* Section colour: a dot, the label and a hairline to the edge */}
                <View
                  className="w-[7px] h-[7px] rounded-full"
                  style={{ backgroundColor: SECTION_COLOR[section] }}
                />
                <P
                  className="text-[13px] uppercase tracking-wider"
                  fontFamily="Rubik-SemiBold"
                  style={{ color: SECTION_COLOR[section] }}
                >
                  {SECTION_LABEL[section]}
                </P>
                <View
                  className="flex-1 h-px opacity-30"
                  style={{ backgroundColor: SECTION_COLOR[section] }}
                />
                {selectMode && pickable.length > 0 && (
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() =>
                      setSelected(s =>
                        all
                          ? s.filter(id => !pickable.includes(id))
                          : [...s, ...pickable.filter(id => !s.includes(id))]
                      )
                    }
                  >
                    <P className="text-[13px] text-primary" fontFamily="Rubik-Medium">
                      {all ? "Deselect all" : "Select all"}
                    </P>
                  </Pressable>
                )}
              </Animated.View>,
              ...runsOf(inSection).flatMap(run =>
                run[0].groupId
                  ? groupBlock(run, run[0].groupId)
                  : run.flatMap(item => [...prepRowFor(item), itemCard(item)])
              ),
              ...(addWarmup && showReady
                ? [
                    <Animated.View key="ready-warmup" {...motion}>
                      <ReadyWarmupCard
                        warmup={ready}
                        forText={warmupFor(matchItems, readyKey)}
                        minutes={warmupMinutes(ready, id => byId.get(id))}
                        drills={readyMissing.length}
                        addTitle="Add all"
                        onAdd={() => addReady(ready.title, readyMissing)}
                        onSee={() => setReadySheet(true)}
                        onHide={hideReady}
                      />
                    </Animated.View>,
                  ]
                : []),
              ...(addWarmup && showReadyIn
                ? [
                    <Animated.View key="ready-warmup-in" {...motion}>
                      <ReadyWarmupInRow
                        line={warmupsInLine(readyIn)}
                        onAddAnother={() => setReadySheet(true)}
                      />
                    </Animated.View>,
                  ]
                : []),
              ...(addWarmup
                ? [
                    <Animated.View key="add-warmup" {...motion}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setPickTo("warmup");
                          setPicking(true);
                        }}
                        className="items-center rounded-2xl py-3 active:opacity-70"
                        style={{
                          borderWidth: 1.5,
                          borderStyle: "dashed",
                          borderColor: WARMUP_ORANGE,
                        }}
                      >
                        <P
                          className="text-[15px]"
                          fontFamily="Rubik-Medium"
                          style={{ color: WARMUP_ORANGE }}
                        >
                          ＋ Add warm-up
                        </P>
                      </Pressable>
                    </Animated.View>,
                  ]
                : []),
              ...(slimSection
                ? [
                    <Animated.View key={`slim-${section}`} {...motion}>
                      <SlimAddRow section={slimSection} onPress={() => pickFor(slimSection)} />
                    </Animated.View>,
                  ]
                : []),
              ...(placingItem
                ? [
                    <Animated.View key={`slot-${section}`} {...motion}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Copy to ${SECTION_LABEL[section]}`}
                        onPress={() => copyToSection(section)}
                        className="items-center rounded-2xl py-3 active:opacity-70"
                        style={{
                          borderWidth: 2,
                          borderStyle: "dashed",
                          borderColor: "#64D2FF",
                          backgroundColor: "rgba(100,210,255,0.07)",
                        }}
                      >
                        <P
                          className="text-[15px]"
                          fontFamily="Rubik-Medium"
                          style={{ color: "#64D2FF" }}
                        >
                          ＋ Copy here
                        </P>
                      </Pressable>
                    </Animated.View>,
                  ]
                : []),
            ];
          })}
          {/* Each guide card has its own add button */}
          {!placingItem && guide !== "cards" && addButton}
          {/* Starting is rarely why a preset is open: the button waits at the end of the list */}
          {!selectMode && !placingItem && items.length > 0 && preset && (
            // Measured on every move: rows added or opened above push the button around
            <View className="mt-3" onLayout={() => measureFirstStart()}>
              <View ref={firstStartRef} collapsable={false}>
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
                    // Starting ends the first workout guide; marked now, as the unmount after
                    // router.replace only dismisses the hint
                    markHintSeen("firstStart");
                    reloadEvents();
                    reloadWorkoutStatus();
                    // A mobility routine opens straight in the guided timer, as Play does
                    if (isMobilityPreset(preset))
                      router.replace({
                        pathname: "/workout/[id]",
                        params: { id: workoutId, play: "main" },
                      });
                    else router.replace(`/workout/${workoutId}`);
                  }}
                />
              </View>
              {estimateMs != null && (
                // Rounded to 5 min: it's a guess, not a promise
                <P className="mt-1.5 text-center text-[13px] text-[#8e8e93]">
                  {`About ${formatDuration(Math.max(1, Math.round(estimateMs / 300_000)) * 300_000)}`}
                </P>
              )}
            </View>
          )}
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
                summary={cardSummary(
                  stuckItem,
                  timedExercise(byId.get(stuckItem.exerciseId), stuckItem.timed),
                  bandNames
                )}
                onDone={() => toggleOpen(stuckItem.id)}
                supersetGroup={stuckItem.supersetGroup}
              />
            </View>
          </Animated.View>
        )}

        {!typing && (selectMode || placingItem) && (
          <View className="absolute bottom-0 left-0 right-0 gap-2 px-5 pt-3 pb-8 bg-background">
            {placingItem ? (
              <>
                <View className="flex-row items-center gap-2">
                  <Icon name="copy" size={15} color="#64D2FF" />
                  <P className="flex-1 text-[13px] text-[#a1a1a6]">
                    Scroll and tap where the copy of{" "}
                    {byId.get(placingItem.exerciseId)?.name ?? "this exercise"} goes
                  </P>
                </View>
                <View className="flex-row gap-2">
                  <RealButton
                    variant="neutral"
                    icon="close"
                    title="Cancel"
                    onPress={() => setPlacing(null)}
                  />
                  <RealButton
                    variant="neutral"
                    className="flex-1"
                    title="Sets & reps to others…"
                    onPress={() => {
                      setPlacing(null);
                      setSelected([]);
                      setCopySource(placingItem.id);
                    }}
                  />
                </View>
              </>
            ) : selectMode ? (
              <>
                <View className="flex-row items-center gap-2">
                  <Icon
                    name={copySource ? "copy" : "select"}
                    size={15}
                    color={copySource ? "#64D2FF" : "#0A84FF"}
                  />
                  <P className="flex-1 text-[13px] text-[#a1a1a6]">
                    {copySource
                      ? `Pick exercises to get ${sourceName}'s ${sourceTarget}`
                      : selected.length === 0
                        ? "Tap exercises to select them"
                        : `${selected.length} selected`}
                  </P>
                  {selected.length > 0 && (
                    <Pressable onPress={() => setSelected([])} hitSlop={8}>
                      <P className="text-[13px] text-primary" fontFamily="Rubik-Medium">
                        Clear
                      </P>
                    </Pressable>
                  )}
                </View>
                {copySource ? (
                  <View className="flex-row gap-2">
                    <RealButton
                      variant="neutral"
                      icon="close"
                      title="Cancel"
                      onPress={endSelectMode}
                    />
                    <RealButton
                      className="flex-1"
                      icon="copy"
                      title={selected.length ? `Copy to ${exercisesText(selected.length)}` : "Copy"}
                      disabled={selected.length === 0}
                      onPress={copyTo}
                    />
                  </View>
                ) : (
                  <View className="flex-row gap-2">
                    <BarAction
                      icon="edit"
                      label="Edit"
                      variant="primary"
                      disabled={selected.length === 0}
                      onPress={() => {
                        setSheetOpens(n => n + 1);
                        setBulkItems(selectedItems);
                        setBulkEditing(true);
                      }}
                    />
                    <BarAction
                      icon={superset?.kind === "split" ? "unlink" : "superset"}
                      label={superset?.kind === "split" ? "Split" : "Superset"}
                      variant="neutral"
                      disabled={!superset}
                      onPress={() => {
                        if (superset?.kind === "group") supersetSelected();
                        if (superset?.kind === "split") splitSelected(superset.groups);
                      }}
                    />
                    <BarAction
                      icon="group"
                      label="Group"
                      variant="neutral"
                      tint={GROUP_PURPLE}
                      disabled={!canSaveAsGroup(items, selected)}
                      onPress={() => {
                        setSheetOpens(n => n + 1);
                        setNaming(true);
                      }}
                    />
                    <BarAction
                      icon="reorder"
                      label="Move / copy"
                      variant="neutral"
                      disabled={selected.length === 0}
                      onPress={async () => {
                        setMovingSection(true);
                        setCounts(await loadTemplateCounts());
                      }}
                    />
                    <BarAction
                      icon="trash"
                      label="Remove"
                      variant="danger"
                      disabled={selected.length === 0}
                      onPress={() => setAskRemove(true)}
                    />
                  </View>
                )}
              </>
            ) : null}
          </View>
        )}
      </KeyboardAvoidingView>

      <PresetHero
        title={preset?.title ?? "Template"}
        emoji={preset?.emoji ?? null}
        subtitle={`${items.length} ${items.length === 1 ? "exercise" : "exercises"}`}
        color={preset?.color ?? "#3a3a39"}
        onMenu={menuItems.length ? () => setMenuOpen(true) : undefined}
        collapse={collapse}
        expanded={heroHeight}
        onMeasure={setHeroHeight}
      />

      <Sheet
        visible={picking}
        front={toastView}
        onClose={() => {
          setPicking(false);
          setPickTo(null);
          setCreatingName(null);
        }}
        // Back on the form steps through its pages, then returns to the picker
        stepBack={() =>
          creatingName !== null
            ? (formBack.current?.() ?? false) || (setCreatingName(null), true)
            : (pickerBack.current?.() ?? false)
        }
        tall
        // The picker and the form each scroll themselves
        fill
      >
        {creatingName !== null ? (
          <ExerciseForm
            initialName={creatingName}
            backRef={formBack}
            onCancel={() => setCreatingName(null)}
            onSave={async (input, image) => {
              const created = await createExercise(input, image);
              setCreatingName(null);
              await reloadExercises();
              await add(created);
              setToast({
                id: toastId.current++,
                title: `${created.name} created`,
                detail: `Added to ${preset?.title ?? "the routine"}`,
              });
            }}
          />
        ) : (
          <ExercisePicker
            // A fresh picker per target, so the Warm-up filter starts on or off as it should
            key={pickTo ?? "default"}
            groups={pickerGroups}
            onPickGroup={pickGroup}
            backRef={pickerBack}
            exercises={exercises}
            addedIds={items.map(i => i.exerciseId)}
            allowRepeat
            onToggle={(e, adding) => (adding ? add(e) : removeLatest(e))}
            // A routine plans bands but not style tags: only "banded …" searches offer this
            addWith={{ styles: false, bands, onAdd: (e, p) => add(e, p.bands) }}
            onCreate={setCreatingName}
            // Accessory (the guide's add) suggests core work, a name suggestedPatterns knows
            suggestFor={
              pickTo === "warmup" ? "Warm-up" : pickTo === "accessory" ? "Core" : preset?.title
            }
            warmupOnly={pickTo === "warmup"}
          />
        )}
        {overlapAsk.sheet}
      </Sheet>

      <Sheet visible={editing} onClose={() => setEditing(false)}>
        {preset && (
          <PresetEditForm
            title={preset.title}
            emoji={preset.emoji}
            color={preset.color}
            onSave={saveEdit}
          />
        )}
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

      {readySheet && (
        <ReadyWarmupSheet
          initial={sheetStart(readyKey, readyIn)}
          suggested={readyKey}
          reason={suggestReason(matchItems, readyKey)}
          exercises={exercises}
          haveIds={items.map(i => i.exerciseId)}
          onAdd={(key, drills) => {
            setReadySheet(false);
            addReady(readyWarmup(key).title, drills);
          }}
          onClose={() => setReadySheet(false)}
        />
      )}

      <BulkEditSheet
        visible={bulkEditing}
        openCount={sheetOpens}
        items={bulkItems}
        kindOf={kindOf}
        nameOf={i => byId.get(i.exerciseId)?.name ?? "Exercise"}
        kgMaxOf={kgMaxOf}
        onClose={() => setBulkEditing(false)}
        onApply={applyBulk}
      />

      <RestForAllSheet
        visible={restForAll}
        openCount={sheetOpens}
        items={plainItems}
        kindOf={kindOf}
        onClose={() => setRestForAll(false)}
        onApply={applyRestForAll}
      />

      <Sheet
        visible={movingSection}
        onClose={() => {
          setMovingSection(false);
          setNewRoutine(false);
        }}
      >
        {newRoutine ? (
          <NewPresetForm
            initialTitle=""
            onCancel={() => setNewRoutine(false)}
            onCreate={async (title, color, emoji) => {
              // All presets, archived too, so the new id never reuses an archived one
              const created = await createPreset(presets, { title, color, emoji });
              setPresets(await loadPresets());
              await copyToRoutine(created, true);
            }}
          />
        ) : (
          <>
            <View className="gap-1">
              <P className="text-xl" fontFamily="Rubik-SemiBold">
                Move {exercisesText(selected.length)} to
              </P>
              <P className="text-[15px] text-[#a1a1a6]">
                They go to the end of the section and leave their supersets.
              </P>
            </View>
            {/* The section they are all in already isn't a move */}
            {SECTIONS.filter(section => !selectedItems.every(i => i.section === section)).map(
              section => (
                <RealButton
                  key={section}
                  variant="neutral"
                  title={SECTION_LABEL[section]}
                  onPress={() => moveSelected(section)}
                />
              )
            )}
            <View className="gap-1 pt-3">
              <P className="text-xl" fontFamily="Rubik-SemiBold">
                Or copy them to
              </P>
              <P className="text-[15px] text-[#a1a1a6]">
                With their sets, reps, kg, notes and supersets.
              </P>
            </View>
            {otherRoutines.map(p => (
              <PresetCopyCard
                key={p.id}
                preset={p}
                total={counts.get(p.id) ?? 0}
                onPress={() => copyToRoutine(p, false)}
              />
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => setNewRoutine(true)}
              className="rounded-2xl px-4 py-3.5 active:opacity-70"
              style={{ borderWidth: 2, borderStyle: "dashed", borderColor: "#0A84FF" }}
            >
              <P className="text-[15px] text-primary" fontFamily="Rubik-Medium">
                ＋ New preset…
              </P>
            </Pressable>
          </>
        )}
      </Sheet>

      <Sheet visible={naming} onClose={() => setNaming(false)}>
        <NameSheet
          key={sheetOpens}
          title="New group"
          subtitle={groupSubtitle}
          initial=""
          button="Save group"
          helper="Edits to these rows will change every routine the group is in."
          onSave={saveAsGroup}
        />
      </Sheet>

      {askRemove && (
        <AskSheet
          title={`Remove ${exercisesText(selected.length)}?`}
          body="They leave this routine. Past workouts keep them."
          onCancel={() => setAskRemove(false)}
        >
          <RealButton variant="danger" icon="trash" title="Remove" onPress={removeSelected} />
        </AskSheet>
      )}

      {askArchive && preset && (
        <AskSheet
          title={`Archive ${preset.title}?`}
          body="It disappears from your presets. Calendar events, workout history and its template stay."
          onCancel={() => setAskArchive(false)}
        >
          <RealButton variant="danger" icon="archive" title="Archive" onPress={archive} />
        </AskSheet>
      )}

      {sender.askSignIn && (
        <AskSheet
          title="Sign in to send"
          body="Sending makes a link on Impulse's server, so it needs your account. The person you send it to doesn't need one."
          onCancel={sender.closeAskSignIn}
        >
          <RealButton
            title="Go to Account"
            onPress={() => {
              sender.closeAskSignIn();
              router.push("/settings");
            }}
          />
          <RealButton variant="neutral" title="Not now" onPress={sender.closeAskSignIn} />
        </AskSheet>
      )}

      <PopoverMenu visible={menuOpen} onClose={() => setMenuOpen(false)} items={menuItems} />
      <PopoverMenu
        visible={stepMenuFor !== null}
        onClose={() => setStepMenuFor(null)}
        items={(() => {
          const s = stepMenuFor && suggestions.get(stepMenuFor.id);
          if (!stepMenuFor || s?.kind !== "step") return [];
          return s.steps.map(step => ({
            key: step.id,
            label: step.name,
            description: "This routine plans it from the next workout.",
            icon: "arrow-up" as const,
            onPress: () => takeStep(stepMenuFor, step),
          }));
        })()}
      />
      <PopoverMenu
        visible={groupMenuFor != null}
        onClose={() => setGroupMenuFor(null)}
        anchor={groupMenuFor?.anchor}
        items={
          groupMenuFor
            ? [
                {
                  key: "edit",
                  label: "Edit group",
                  icon: "edit",
                  tint: MENU_TINT.blue,
                  onPress: () => router.push(`/groups/${groupMenuFor.id}`),
                },
                {
                  key: "remove",
                  label: "Remove from routine",
                  icon: "trash",
                  tint: MENU_TINT.red,
                  destructive: true,
                  onPress: () => removeGroup(groupMenuFor.id),
                },
              ]
            : []
        }
      />

      {/* While the picker is open the toast goes inside its sheet, or the sheet would cover it */}
      {infoFor && (
        <ExerciseSheet
          exercise={infoFor}
          all={exercises}
          entry="preset"
          top={<RestBanner color={preset?.color ?? "#0A84FF"} />}
          onClose={() => setInfoFor(null)}
        />
      )}
      {!picking && toastView}
      {/* In the screen's own tree, over the list (piece ② Hosts) */}
      <HintMark
        id="firstStart"
        hint={firstStart}
        title={HINTS.firstStart.title}
        body={HINTS.firstStart.body}
      />
    </SafeAreaView>
  );
}

const WARMUP_ORANGE = "#FF9F0A";

/** "🔥 Warm up Dip with Dip shrug ＋ ✕", right above the exercise it warms up. */
const PrepRow = ({
  prepName,
  forName,
  onAdd,
  onHide,
}: {
  prepName: string;
  forName: string;
  onAdd: () => void;
  onHide: () => void;
}) => (
  <View
    className="flex-row items-center gap-2 py-1.5 pl-3 pr-1.5 rounded-[12px]"
    style={{ borderWidth: 1, borderStyle: "dashed", borderColor: "rgba(255,159,10,0.4)" }}
  >
    <Icon name="flame" size={15} color={WARMUP_ORANGE} />
    <P className="flex-1 text-[14px] text-[#a1a1a6]" numberOfLines={2}>
      {`Warm up ${forName} with `}
      <P className="text-white" fontFamily="Rubik-SemiBold">
        {prepName}
      </P>
    </P>
    <RealButton
      variant="neutral"
      size="pillSm"
      icon="add"
      accessibilityLabel={`Add ${prepName} before ${forName}`}
      onPress={onAdd}
    />
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Don't suggest ${prepName} here`}
      onPress={onHide}
      hitSlop={8}
      className="items-center justify-center size-8"
    >
      <Icon name="close" size={18} color="#6b6b6e" />
    </Pressable>
  </View>
);

// Swipe left like a set in a workout: a short pull opens Remove, no swipe from the left
const SWIPE = {
  friction: 2,
  rightThreshold: 40,
  overshootRight: false,
  dragOffsetFromRight: -30,
  dragOffsetFromLeft: 10000,
} as const;

/**
 * Behind a swiped exercise card: takes it out of the routine (with Undo). Hidden until the swipe
 * starts, or its red shows past the closed card's rounded corners.
 */
const RemoveAction = ({
  progress,
  onPress,
}: {
  progress: SharedValue<number>;
  onPress: () => void;
}) => {
  const style = useAnimatedStyle(() => ({ opacity: progress.value > 0.01 ? 1 : 0 }));
  return (
    <Animated.View style={[{ flexDirection: "row" }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove exercise"
        onPress={onPress}
        className="items-center justify-center ml-2 rounded-xl w-[84px] bg-[#3a2321]"
      >
        <Icon name="trash" size={20} color="#ff6961" />
        <P className="text-[13px] text-[#ff6961]" fontFamily="Rubik-Medium">
          Remove
        </P>
      </Pressable>
    </Animated.View>
  );
};
