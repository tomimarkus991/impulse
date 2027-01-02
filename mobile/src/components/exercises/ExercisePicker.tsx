import { useIsFocused } from "expo-router";
import { Icon } from "../ui/Icon";
import React, {
  type MutableRefObject,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BackHandler, Pressable, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { type Pattern, type SelectEquipment, type SelectExercise } from "../../db/types";
import {
  activeFilterCount,
  matchesFilter,
  NO_FILTER,
  type ExerciseFilter,
} from "../../workout/exerciseFilter";
import {
  abbreviationsIn,
  bestMatches,
  describedMatches,
  groupByPattern,
  modifierLabel,
  modifierMatches,
  type Modifiers,
  searchExercises,
  searchWithModifiers,
  spellOut,
} from "../../workout/exerciseSearch";
import { TAG_LABEL, type StyleTag } from "../../workout/setTags";
import { BandChip } from "../workout/BandChip";
import { exerciseInfo } from "../../db/exerciseInfo";
import { isCalisthenics, isPersonal } from "../../db/seed/library";
import { suggestExercises } from "../../workout/exerciseSuggestions";
import { useLevel } from "../../settings/profile";
import { PATTERN_COLOR, PATTERN_LABEL } from "../../workout/labels";
import { P } from "../P";
import { Field } from "../ui/Field";
import { Lip } from "../ui/Lip";
import { AskSheet } from "../ui/AskSheet";
import { cardLift, RealButton } from "../ui/RealButton";
import { SHEET_COLOR, SheetFlatList, useInSheet, useSheetLayer } from "../ui/Sheet";
import { RECENT_FOLDED, recentExercises } from "../../workout/recents";
import type { GroupSummary } from "../../db/exerciseGroups";
import { GroupList } from "../groups/GroupList";
import { SlidingTabs } from "../ui/SlidingTabs";
import {
  getRecentExerciseIds,
  getRecentSearches,
  rememberExercise,
  rememberSearch,
} from "../../settings/pickerRecents";
import { ActiveFilters, ExerciseFilterPanel } from "./ExerciseFilterPanel";
import { CornerButton, metaOf } from "./ExerciseInfo";
import { ExercisePages, openFullProgress } from "./ExerciseSheet";
import { Picture } from "./ExercisePicture";
import { toFilm } from "./toFilm";

// Drawing every card in the same frame the sheet opens drops the slide's frames and stalls the
// tap, and the library has hundreds of exercises: the list draws only the rows near the screen,
// starting with a few card rows.
const FIRST_ROWS = 6;
/** Chalk white, so the calisthenics header doesn't share a pattern's colour */
const CALISTHENICS_COLOR = "#E8E6DF";
/** The app's blue, apart from every pattern colour */
const BEST_COLOR = "#0A84FF";
/** Pink: the purple of the mockup is Straight arm's, and this list sits among pattern sections */
const DESCRIBED_COLOR = "#FF8AD8";
/** Fewer name matches than this, and the search also looks at what exercises do */
const DESCRIBED_BELOW = 4;
/** Cards in the Matches the description section */
const DESCRIBED_MAX = 8;
/** What a described search reads: the main muscles and the steps */
const describeExercise = (e: SelectExercise) => {
  const info = exerciseInfo(e);
  return { muscles: info.muscles.primary, instructions: info.instructions };
};

/** One row of the list: the create button, a section header, two cards side by side, or a note. */
type Row =
  | { type: "create"; key: string }
  | { type: "preset"; key: string; exercise: SelectExercise }
  | { type: "header"; key: string; label: string; color?: string; count?: number }
  | { type: "cards"; key: string; items: SelectExercise[] }
  | { type: "empty"; key: string }
  | { type: "hint"; key: string; text: string }
  | { type: "more"; key: string; section: string; open: boolean; hidden: number };

const cardRows = (items: SelectExercise[], prefix: string): Row[] =>
  pairs(items).map(row => ({ type: "cards", key: `${prefix}:${row[0].id}`, items: row }));

/** A section's cards, cut to `folded` with a Show more row unless it's open. */
const foldedRows = (
  items: SelectExercise[],
  prefix: string,
  folded: number,
  open: boolean
): Row[] => [
  ...cardRows(open ? items : items.slice(0, folded), prefix),
  ...(items.length > folded
    ? [
        {
          type: "more",
          key: `${prefix}-more`,
          section: prefix,
          open,
          hidden: items.length - folded,
        } as const,
      ]
    : []),
];

/** A search with modifier words ("banded pull up") offers this many base exercises with them */
const PRESET_ROWS = 3;

/** What a search's modifier words add to the exercise: bands on every set, style tags */
export type AddPreset = { bands?: string[]; styles?: StyleTag[] };

const BAND_TINT = { bg: "#0A84FF26", text: "#5eb0ff" };
const STYLE_TINT = { bg: "#FF9F0A26", text: "#ffc266" };
const WEIGHT_TINT = { bg: "#30D15826", text: "#7ee29a" };

const PresetTag = ({ label, tint }: { label: string; tint: { bg: string; text: string } }) => (
  <View className="rounded-[6px] px-1.5 py-0.5" style={{ backgroundColor: tint.bg }}>
    <P className="text-[11px]" fontFamily="Rubik-SemiBold" style={{ color: tint.text }}>
      {label}
    </P>
  </View>
);

/** A base exercise offered with the search's band or style: its name, what comes with it, ＋ */
const PresetRow = ({
  exercise,
  modifiers,
  added,
  onAdd,
  onPress,
}: {
  exercise: SelectExercise;
  modifiers: Modifiers;
  added: boolean;
  onAdd: () => void;
  onPress: () => void;
}) => {
  const label = modifierLabel(modifiers).toLowerCase();
  return (
    <View className="mb-2.5 flex-row items-center rounded-2xl bg-[#262625]" style={cardLift}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${exercise.name}, ${label}`}
        onPress={onPress}
        className="flex-1 flex-row items-center gap-3 p-2"
      >
        <View className="w-14 overflow-hidden rounded-xl">
          <Picture exercise={exercise} shape="square" />
        </View>
        <View className="flex-1 gap-1">
          <P className="text-[14px]" fontFamily="Rubik-Medium">
            {exercise.name}
          </P>
          <View className="flex-row flex-wrap gap-1">
            {modifiers.band && <PresetTag label="+ band" tint={BAND_TINT} />}
            {modifiers.weighted && <PresetTag label="+ weighted" tint={WEIGHT_TINT} />}
            {modifiers.styles.map(t => (
              <PresetTag key={t} label={TAG_LABEL[t]} tint={STYLE_TINT} />
            ))}
          </View>
        </View>
      </Pressable>
      <View className="pr-2.5">
        <RealButton
          size="pillSm"
          variant={added ? "success" : "primary"}
          icon={added ? "check" : "add"}
          accessibilityLabel={
            added ? `${exercise.name} added, ${label}` : `Add ${exercise.name}, ${label}`
          }
          // Once added it stays ✓ for this search; the workout's own card takes it from there
          onPress={added ? () => {} : onAdd}
        />
      </View>
    </View>
  );
};

/** My exercises shows three rows of two before Show more */
const MINE_FOLDED = 6;
/** Suggestions show five rows of two before Show more */
const SUGGESTED_FOLDED = 10;

const pairs = <T,>(list: T[]) =>
  Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => list.slice(i * 2, i * 2 + 2));

/**
 * Every build but production: a camera on each exercise without a picture yet (its own or the
 * library's), until it gets one.
 */
const NoPictureBadge = ({ exercise }: { exercise: SelectExercise }) => {
  if (!toFilm?.(exercise)) return null;
  return (
    <View
      accessibilityLabel="No picture yet"
      style={{
        position: "absolute",
        top: 9,
        left: 7,
        height: 24,
        paddingHorizontal: 6,
        borderRadius: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        backgroundColor: "rgba(0,0,0,0.55)",
      }}
    >
      <Icon name="video" size={13} color="#FFD60A" />
    </View>
  );
};

/**
 * Memoised, with callbacks that take the exercise, so a picker re-render (opening the filter,
 * adding one exercise) only redraws the cards that changed.
 */
const ExerciseCard = React.memo(function ExerciseCard({
  exercise,
  added,
  leaving = false,
  onLeft,
  onToggle,
  onEdit,
  onPress,
}: {
  exercise: SelectExercise;
  /** Shrinks and fades out, then calls onLeft (a suggestion that was just added) */
  leaving?: boolean;
  onLeft?: (id: string) => void;
  /** Undefined when the picker doesn't add (the Exercises tab) */
  added?: boolean;
  onToggle?: (exercise: SelectExercise) => void;
  /** On a long press; tapping shows the details */
  onEdit?: (exercise: SelectExercise) => void;
  onPress: (exercise: SelectExercise) => void;
}) {
  const reduceMotion = useReducedMotion();
  const gone = useSharedValue(0);
  useEffect(() => {
    if (!leaving) return;
    const left = () => onLeft?.(exercise.id);
    if (reduceMotion) return left();
    gone.value = withTiming(1, { duration: 250, easing: Easing.in(Easing.cubic) }, done => {
      if (done) runOnJS(left)();
    });
  }, [leaving, reduceMotion, gone, onLeft, exercise.id]);
  // Archived cards stay dimmed; the fade multiplies on top
  const base = exercise.archived ? 0.5 : 1;
  const leave = useAnimatedStyle(() => ({
    opacity: base * (1 - gone.value),
    transform: [{ scale: 1 - 0.15 * gone.value }],
  }));
  return (
    <Animated.View
      className="flex-1 overflow-hidden rounded-2xl bg-[#262625]"
      style={[cardLift, leave]}
      pointerEvents={leaving ? "none" : "auto"}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${exercise.name}, ${PATTERN_LABEL[exercise.pattern as Pattern]}, ${metaOf(exercise).join(", ")}`}
        accessibilityHint={onEdit ? "Long press to edit" : undefined}
        onPress={() => onPress(exercise)}
        onLongPress={onEdit && (() => onEdit(exercise))}
      >
        <Picture exercise={exercise} shape="card" />
        <View className="gap-0.5 px-2.5 py-2">
          {/* The whole name, on as many lines as it needs; the card beside it grows to match */}
          <P className="text-[14px]" fontFamily="Rubik-Medium">
            {exercise.name}
          </P>
          <P className="text-[11px] text-[#8e8e93]" numberOfLines={1}>
            {metaOf(exercise).join(" · ")}
          </P>
        </View>
      </Pressable>
      <NoPictureBadge exercise={exercise} />
      {onToggle && (
        <CornerButton
          icon={added ? "check" : "add"}
          label={added ? `Remove ${exercise.name}` : `Add ${exercise.name}`}
          onPress={() => onToggle(exercise)}
          variant={added ? "success" : "primary"}
          style={{ top: 7, right: 7 }}
        />
      )}
    </Animated.View>
  );
});

/** A heading with a swatch in the colour its items have on the body, so the body reads as a key */
/** The exercise's About and Progress pages, over the list: what tapping a card opens. */
const ExerciseInfo = ({
  exercise,
  all,
  onOpen,
  added,
  onToggle,
  onAddAnother,
  onClose,
  dismissRef,
  background,
}: {
  exercise: SelectExercise;
  /** Every exercise, to find the steps it belongs to */
  all: SelectExercise[];
  /** Shows another exercise's details in place (a step on its progression) */
  onOpen: (exercise: SelectExercise) => void;
  added?: boolean;
  onToggle?: () => void;
  /** Shown beside Remove once added, where the same exercise can go in twice */
  onAddAnother?: () => void;
  /** Once it has slid away */
  onClose: () => void;
  /** Set to "slide away, then close", for the picker's back button and Add */
  dismissRef: MutableRefObject<(() => void) | null>;
  background: string;
}) => {
  // In a sheet, a drag down slides this page off the list instead of closing the whole sheet
  const { style: slide, dismiss } = useSheetLayer(onClose);
  // In a sheet the full progress page would open behind it, so it gets no link there
  const inSheet = useInSheet();
  useEffect(() => {
    dismissRef.current = dismiss;
    return () => {
      dismissRef.current = null;
    };
  }, [dismissRef, dismiss]);
  return (
    <Animated.View
      className="absolute inset-0"
      accessibilityViewIsModal
      style={[{ zIndex: 10, backgroundColor: background }, slide]}
    >
      <ExercisePages
        exercise={exercise}
        all={all}
        initialTab="about"
        onOpen={onOpen}
        onClose={dismiss}
        onFullPage={inSheet ? undefined : openFullProgress}
        aboutFooter={
          <>
            {onToggle && added && onAddAnother && (
              <RealButton variant="primary" icon="add" title="Add another" onPress={onAddAnother} />
            )}
            {onToggle && (
              <RealButton
                variant={added ? "neutral" : "primary"}
                icon={added ? "remove" : "add"}
                title={added ? "Remove" : "Add"}
                onPress={onToggle}
              />
            )}
          </>
        }
      />
    </Animated.View>
  );
};

export const ExercisePicker = ({
  exercises: all,
  onEdit,
  canEdit = () => true,
  addedIds,
  onToggle,
  allowRepeat = false,
  onCreate,
  suggestFor,
  suggested,
  header,
  warmupOnly = false,
  background = SHEET_COLOR,
  backRef,
  addWith,
  groups,
  onPickGroup,
}: {
  exercises: SelectExercise[];
  /** Long-pressing a card opens the edit form; tapping it shows its details */
  onEdit?: (exercise: SelectExercise) => void;
  /** Which cards onEdit applies to; all of them by default */
  canEdit?: (exercise: SelectExercise) => boolean;
  /** Exercises already in the preset or workout; they show a ✓. */
  addedIds?: string[];
  /** The ＋/✓ button: `added` is true when the exercise should be added, false to remove it. */
  onToggle?: (exercise: SelectExercise, added: boolean) => void;
  /**
   * The same exercise can go in more than once (a routine, a workout): ✓ asks "Add another" or
   * "Remove" instead of removing at once.
   */
  allowRepeat?: boolean;
  /** Offered when the search has no exact match; gets the typed name. Saved as the user's own. */
  onCreate: (name: string) => void;
  /** A preset name; names the app knows (Push, Pull, Legs…) get a suggestions row. */
  suggestFor?: string;
  /** Suggestions of the caller's own, in place of suggestFor's, e.g. the same movement pattern */
  suggested?: { label: string; items: SelectExercise[] };
  /** Above the search field, e.g. a title or how many sets each added exercise gets */
  header?: React.ReactNode;
  /** Opens with the "Warm-up exercises only" filter on (it can be turned off) */
  warmupOnly?: boolean;
  /** What the picker sits on; the filter and info panels cover the list in this colour */
  background?: string;
  /**
   * Set to "close the open info or filter panel": true if one was open. For a screen's own back
   * button; Android's back button is handled here.
   */
  backRef?: MutableRefObject<(() => boolean) | null>;
  /**
   * A search with modifier words ("banded pull up", "explosive push up") offers the base
   * exercises to add with them. Only where the caller can apply them: `styles` false hides the
   * offer for a style word; `bands` are the user's, and with several the ＋ asks which.
   */
  addWith?: {
    styles: boolean;
    bands: SelectEquipment[];
    onAdd: (exercise: SelectExercise, preset: AddPreset) => void;
  };
  /**
   * Exercise groups to offer next to the exercises (spec 20). With onPickGroup, an Exercises /
   * Groups switch shows above the search, like the exercise library's.
   */
  groups?: GroupSummary[];
  /** Tapping a group on the Groups side */
  onPickGroup?: (groupId: string) => void;
}) => {
  const [tab, setTab] = useState<PickerTab>("exercises");
  const withGroups = !!groups && !!onPickGroup;
  const names = useMemo(() => new Map(all.map(e => [e.id, e.name])), [all]);
  if (withGroups && tab === "groups")
    return (
      <View className="flex-1 gap-3">
        <SlidingTabs options={PICKER_TABS} value={tab} onChange={setTab} />
        <GroupList groups={groups} names={names} onPress={onPickGroup} />
      </View>
    );
  return (
    <ExerciseList
      {...{ all, onEdit, canEdit, addedIds, onToggle, allowRepeat, onCreate, suggestFor }}
      {...{ suggested, warmupOnly, background, backRef, addWith }}
      header={
        withGroups || header ? (
          <View className="gap-3">
            {withGroups && <SlidingTabs options={PICKER_TABS} value={tab} onChange={setTab} />}
            {header}
          </View>
        ) : undefined
      }
    />
  );
};

type PickerTab = "exercises" | "groups";
const PICKER_TABS: { value: PickerTab; label: string }[] = [
  { value: "exercises", label: "Exercises" },
  { value: "groups", label: "Groups" },
];

/** The exercise side of ExercisePicker: search, filters, sections and cards */
const ExerciseList = ({
  all,
  onEdit,
  canEdit = () => true,
  addedIds,
  onToggle,
  allowRepeat = false,
  onCreate,
  suggestFor,
  suggested,
  header,
  warmupOnly = false,
  background = SHEET_COLOR,
  backRef,
  addWith,
}: Omit<React.ComponentProps<typeof ExercisePicker>, "exercises" | "groups" | "onPickGroup"> & {
  all: SelectExercise[];
}) => {
  // Archived exercises stay in the database for logged workouts but never show here or in the count
  const exercises = useMemo(() => all.filter(e => !e.archived), [all]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ExerciseFilter>({
    ...NO_FILTER,
    warmupOnly,
  });
  const [filterOpen, setFilterOpen] = useState(false);
  // What you added and searched for lately, so the usual picks are at the top
  // Read once: the list stays put while the picker is open
  const [recentIds] = useState(getRecentExerciseIds);
  const [recentSearches] = useState(getRecentSearches);
  // Sections opened with Show more (recent, mine)
  const [openSections, setOpenSections] = useState<ReadonlySet<string>>(new Set());
  const toggleSection = (section: string) =>
    setOpenSections(s => {
      const next = new Set(s);
      if (!next.delete(section)) next.add(section);
      return next;
    });
  const [infoId, setInfoId] = useState<string | null>(null);

  // Back closes an open panel first, the way it would leave a page, before leaving the screen
  const infoDismiss = useRef<(() => void) | null>(null);
  const closeInfo = useCallback(
    () => (infoDismiss.current ? infoDismiss.current() : setInfoId(null)),
    []
  );
  const closePanel = useCallback(() => {
    if (infoId) closeInfo();
    else if (filterOpen) setFilterOpen(false);
    else return false;
    return true;
  }, [infoId, filterOpen, closeInfo]);
  // Only while its screen is in front: a tab stays mounted under a pushed page, and its picker
  // mustn't swallow that page's back
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    if (backRef) backRef.current = closePanel;
    const sub = BackHandler.addEventListener("hardwareBackPress", closePanel);
    return () => {
      sub.remove();
      // Unmounted (the Groups tab): a closed panel can't swallow the screen's back
      if (backRef?.current === closePanel) backRef.current = null;
    };
  }, [backRef, closePanel, focused]);

  // A tap shows ✓ (or +) at once; the save and the screen's reload catch up after
  const [pending, setPending] = useState<ReadonlyMap<string, boolean>>(new Map());
  const addedKey = (addedIds ?? []).join(",");
  useEffect(() => {
    // Forget the taps the screen now agrees with
    const saved = new Set(addedKey ? addedKey.split(",") : []);
    setPending(p => {
      const left = [...p].filter(([id, on]) => saved.has(id) !== on);
      return left.length === p.size ? p : new Map(left);
    });
  }, [addedKey]);
  const added = new Set(addedIds ?? []);
  for (const [id, on] of pending) {
    if (on) added.add(id);
    else added.delete(id);
  }
  // "banded pull up": Pull-up and the like, to add with a band
  const offerPresets = !!addWith;
  const offerStyles = !!addWith?.styles;
  const preset = useMemo(() => {
    if (!offerPresets) return null;
    const { modifiers, items } = modifierMatches(exercises, query);
    if (!modifiers || (modifiers.styles.length > 0 && !offerStyles)) return null;
    const shown = items
      .filter(e => matchesFilter(e, filter, exerciseInfo, undefined, toFilm))
      .slice(0, PRESET_ROWS);
    return shown.length ? { modifiers, items: shown } : null;
  }, [offerPresets, offerStyles, exercises, query, filter]);
  // Without those rows, "band shoulder press" still lists Shoulder press: the search drops the
  // modifier words when the whole query finds nothing
  const searched = useMemo(
    () =>
      preset ? searchExercises(exercises, query, null) : searchWithModifiers(exercises, query),
    [exercises, query, preset]
  );
  const matches = useMemo(
    () => searched.filter(e => matchesFilter(e, filter, exerciseInfo, undefined, toFilm)),
    [searched, filter]
  );
  const filterCount = activeFilterCount(filter);
  // The search field counts what it searches: the library narrowed by the filters (Warm-up: ~80)
  const searchable = useMemo(
    () =>
      filterCount > 0
        ? exercises.filter(e => matchesFilter(e, filter, exerciseInfo, undefined, toFilm)).length
        : exercises.length,
    [exercises, filter, filterCount]
  );
  const trimmed = query.trim();
  // "fl" could be many things; the user picks "front lever" instead of the search guessing
  const shortForms = abbreviationsIn(query);
  const exact = matches.some(e => e.name.toLowerCase() === trimmed.toLowerCase());
  // Rows added with their preset, by search and exercise, so ＋ turns ✓
  const [presetAdded, setPresetAdded] = useState<ReadonlySet<string>>(new Set());
  const presetKey = (e: SelectExercise) => `${trimmed.toLowerCase()}:${e.id}`;
  // With several bands, which one the exercise gets is asked first
  const [askBand, setAskBand] = useState<SelectExercise | null>(null);
  const activeBands = useMemo(
    () => (addWith?.bands ?? []).filter(b => !b.archived && b.type === "band"),
    [addWith?.bands]
  );
  const addPreset = (e: SelectExercise, bandId?: string) => {
    if (!addWith || !preset) return;
    const { band, styles } = preset.modifiers;
    if (band && bandId === undefined && activeBands.length > 1) return setAskBand(e);
    // No band owned: the exercise still goes in, with no band planned
    const bands = band ? [bandId ?? activeBands[0]?.id].filter((id): id is string => !!id) : [];
    setPresetAdded(s => new Set(s).add(presetKey(e)));
    rememberExercise(e.id);
    rememberSearch(trimmed);
    setTimeout(
      () =>
        addWith.onAdd(e, {
          ...(bands.length ? { bands } : {}),
          ...(styles.length ? { styles } : {}),
        }),
      0
    );
  };
  // While searching, the closest names go on top, so "pull up" shows Pull-up first instead of
  // deep in its section; they're left out of the sections below
  const best = useMemo(() => bestMatches(matches, query), [matches, query]);
  // "bending to left and right" names nothing; the exercises whose muscles or steps say it do
  const described = useMemo(() => {
    if (!query.trim() || matches.length >= DESCRIBED_BELOW) return [];
    const shown = new Set(matches.map(e => e.id));
    return describedMatches(
      exercises.filter(
        e =>
          !e.archived &&
          !shown.has(e.id) &&
          matchesFilter(e, filter, exerciseInfo, undefined, toFilm)
      ),
      query,
      describeExercise,
      DESCRIBED_MAX
    );
  }, [query, matches, exercises, filter]);
  const rest = useMemo(() => {
    const top = new Set(best.map(e => e.id));
    return top.size ? matches.filter(e => !top.has(e.id)) : matches;
  }, [matches, best]);
  // Sorting by name is slow on Hermes (localeCompare); only redo it when the matches change
  // The user's own exercises get their own section at the top, so they're out of the groups
  const mine = useMemo(() => rest.filter(e => isPersonal(e.id)), [rest]);
  // Calisthenics comes next as one section (kept in pattern order inside), out of the pattern groups
  const { calisthenics, groups } = useMemo(() => {
    const library = rest.filter(e => !isPersonal(e.id));
    return {
      calisthenics: groupByPattern(library.filter(e => isCalisthenics(e.id))).flatMap(g => g.items),
      groups: groupByPattern(library.filter(e => !isCalisthenics(e.id))),
    };
  }, [rest]);
  // Suggestions only while browsing; a search or filter is the user saying what they want
  // A suggested card the user just added fades out first; only then does the list close the gap
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set());
  const cardLeft = useCallback(
    (id: string) =>
      setLeaving(s => {
        const next = new Set(s);
        next.delete(id);
        return next;
      }),
    []
  );
  // Taps count before the save lands, so a card that has faded out doesn't come back meanwhile
  const hiddenKey = [...added]
    .filter(id => !leaving.has(id))
    .sort()
    .join(",");
  const level = useLevel();
  const suggestions = useMemo(() => {
    if (trimmed || filterCount > 0) return [];
    const hidden = hiddenKey ? hiddenKey.split(",") : [];
    if (suggested) return suggested.items.filter(e => !hidden.includes(e.id));
    return suggestFor ? suggestExercises(suggestFor, exercises, hidden, undefined, level) : [];
  }, [suggestFor, suggested, trimmed, filterCount, exercises, hiddenKey, level]);
  const suggestedLabel = suggested?.label ?? `Suggested for ${suggestFor}`;

  // The exercise whose ✓ was tapped, where it can go in twice: asks what to do
  const [asking, setAsking] = useState<SelectExercise | null>(null);
  const copies = (id: string) => (addedIds ?? []).filter(x => x === id).length;
  const change =
    onToggle &&
    ((e: SelectExercise, next: boolean) => {
      // Taking out one of two copies leaves it added
      if (next || copies(e.id) <= 1) setPending(p => new Map(p).set(e.id, next));
      if (next) {
        // Saved for next time only: moving the card into Recent now would yank it from under you
        rememberExercise(e.id);
        // A search that ended in an add is one worth offering again
        if (trimmed) rememberSearch(trimmed);
      }
      if (next && suggestions.some(s => s.id === e.id)) setLeaving(s => new Set(s).add(e.id));
      // After this frame, so the button changes before the save and reload start
      setTimeout(() => onToggle(e, next), 0);
      return next;
    });
  const toggle =
    change &&
    ((e: SelectExercise) => {
      if (allowRepeat && added.has(e.id)) {
        setAsking(e);
        return false;
      }
      return change(e, !added.has(e.id));
    });
  const info = infoId ? exercises.find(e => e.id === infoId) : undefined;
  // Stable card callbacks that read the latest props, so memoised cards don't redraw
  const latest = useRef({ toggle, onEdit });
  latest.current = { toggle, onEdit };
  const cardToggle = useCallback((e: SelectExercise) => latest.current.toggle?.(e), []);
  const cardInfo = useCallback((e: SelectExercise) => setInfoId(e.id), []);
  const cardEdit = useCallback((e: SelectExercise) => latest.current.onEdit?.(e), []);
  const card = (e: SelectExercise, suggested: boolean) => (
    <ExerciseCard
      key={e.id}
      exercise={e}
      leaving={suggested && leaving.has(e.id)}
      onLeft={cardLeft}
      added={onToggle ? added.has(e.id) : undefined}
      onToggle={onToggle ? cardToggle : undefined}
      onEdit={onEdit && canEdit(e) ? cardEdit : undefined}
      onPress={cardInfo}
    />
  );

  // Only while browsing, like the suggestions
  const recent = useMemo(
    () => (!trimmed && filterCount === 0 ? recentExercises(recentIds, exercises) : []),
    [trimmed, filterCount, recentIds, exercises]
  );

  const rows: Row[] = [
    ...(preset
      ? [
          { type: "header", key: "preset", label: modifierLabel(preset.modifiers) } as const,
          ...preset.items.map(
            e => ({ type: "preset", key: `preset:${e.id}`, exercise: e }) as const
          ),
        ]
      : []),
    ...(trimmed && !exact ? [{ type: "create", key: "create" } as const] : []),
    ...(best.length > 0
      ? [
          { type: "header", key: "best", label: "Best match", color: BEST_COLOR } as const,
          ...cardRows(best, "best"),
        ]
      : []),
    ...(described.length > 0
      ? [
          {
            type: "header",
            key: "described",
            label: "Matches the description",
            color: DESCRIBED_COLOR,
          } as const,
          ...(matches.length === 0
            ? [
                {
                  type: "hint",
                  key: "described-hint",
                  text: "No name has these words, so these are from what the exercises do",
                } as const,
              ]
            : []),
          ...cardRows(described, "described"),
        ]
      : []),
    ...(recent.length > 0
      ? [
          { type: "header", key: "recent", label: "Recent" } as const,
          ...foldedRows(recent, "recent", RECENT_FOLDED, openSections.has("recent")),
        ]
      : []),
    ...(suggestions.length > 0
      ? [
          { type: "header", key: "suggested", label: suggestedLabel } as const,
          ...foldedRows(suggestions, "suggested", SUGGESTED_FOLDED, openSections.has("suggested")),
        ]
      : []),
    ...(mine.length > 0
      ? [
          { type: "header", key: "mine", label: "My exercises", count: mine.length } as const,
          // Folded only while browsing: a search or filter shows every match
          ...(trimmed || filterCount > 0
            ? cardRows(mine, "mine")
            : foldedRows(mine, "mine", MINE_FOLDED, openSections.has("mine"))),
        ]
      : []),
    ...(calisthenics.length > 0
      ? [
          {
            type: "header",
            key: "calisthenics",
            label: "Calisthenics",
            color: CALISTHENICS_COLOR,
            count: calisthenics.length,
          } as const,
          ...cardRows(calisthenics, "calisthenics"),
        ]
      : []),
    ...(groups.length === 0 &&
    best.length === 0 &&
    described.length === 0 &&
    mine.length === 0 &&
    calisthenics.length === 0 &&
    (!trimmed || filterCount > 0)
      ? [{ type: "empty", key: "empty" } as const]
      : []),
    ...groups.flatMap(g => [
      {
        type: "header",
        key: g.pattern,
        label: PATTERN_LABEL[g.pattern],
        color: PATTERN_COLOR[g.pattern],
        count: g.items.length,
      } as const,
      ...cardRows(g.items, g.pattern),
    ]),
  ];

  const renderRow = (row: Row) => {
    switch (row.type) {
      case "preset":
        return (
          preset && (
            <PresetRow
              exercise={row.exercise}
              modifiers={preset.modifiers}
              added={presetAdded.has(presetKey(row.exercise))}
              onAdd={() => addPreset(row.exercise)}
              onPress={() => setInfoId(row.exercise.id)}
            />
          )
        );
      case "create":
        return (
          <View className="pb-2.5">
            <RealButton
              variant="outline"
              icon="add"
              title={`Create "${trimmed}"`}
              onPress={() => onCreate(trimmed)}
            />
          </View>
        );
      case "hint":
        return (
          <P className="-mt-1.5 pb-2.5 text-[13px]" style={{ color: "#8e8e93" }}>
            {row.text}
          </P>
        );
      case "empty":
        return (
          <P className="py-8 text-center text-[#8e8e93]">
            {filterCount > 0 ? "No exercises match the filter" : "No exercises here yet"}
          </P>
        );
      case "more":
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: row.open }}
            onPress={() => toggleSection(row.section)}
            className="flex-row items-center self-center gap-1 px-3 pb-2.5"
            hitSlop={6}
          >
            <P className="text-[14px] text-primary" fontFamily="Rubik-Medium">
              {row.open ? "Show less" : `Show ${row.hidden} more`}
            </P>
            <Icon name={row.open ? "chevron-up" : "chevron-down"} size={15} color="#0A84FF" />
          </Pressable>
        );
      case "header":
        return (
          <View accessibilityRole="header" className="flex-row items-center gap-2 pt-3 pb-2.5">
            {row.color && (
              <View className="rounded-full size-2.5" style={{ backgroundColor: row.color }} />
            )}
            <P
              className="text-[13px] uppercase tracking-wider"
              fontFamily="Rubik-SemiBold"
              style={{ color: row.color ?? "#8e8e93" }}
            >
              {row.label}
            </P>
            {row.count != null && <P className="text-[13px] text-[#636366]">{row.count}</P>}
          </View>
        );
      case "cards":
        return (
          <View className="flex-row gap-2.5 pb-2.5">
            {row.items.map(e => card(e, row.key.startsWith("suggested:")))}
            {row.items.length === 1 && <View className="flex-1" />}
          </View>
        );
    }
  };

  const covered = filterOpen || !!info;
  return (
    <View className="flex-1 gap-3">
      {header && (
        <View
          style={{ opacity: covered ? 0 : 1 }}
          importantForAccessibility={covered ? "no-hide-descendants" : "auto"}
        >
          {header}
        </View>
      )}
      {/* Android draws the raised search field over any overlay, whatever its zIndex, and an
          overlay raised above it casts a shadow; so the row hides while an overlay covers it */}
      <View
        className="flex-row items-stretch gap-2"
        style={{ opacity: covered ? 0 : 1 }}
        importantForAccessibility={covered ? "no-hide-descendants" : "auto"}
      >
        <View className="flex-1">
          <Field
            accessibilityLabel="Search exercises"
            placeholder={`Search ${searchable} exercises`}
            value={query}
            onChangeText={setQuery}
            onClear={() => setQuery("")}
            returnKeyType="search"
            onSubmitEditing={() => trimmed && rememberSearch(trimmed)}
          />
        </View>
        <View style={{ width: 52 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={filterCount > 0 ? `Filter, ${filterCount} on` : "Filter exercises"}
            onPress={() => setFilterOpen(true)}
            style={{ flex: 1 }}
          >
            {({ pressed }) => (
              // Stretched to the search field's height (row items-stretch), so both end level
              <Lip
                pressed={pressed}
                lip={4}
                sink={2}
                style={{ flex: 1 }}
                radius={14}
                color={filterCount > 0 ? "#0A84FF" : "#3a3a39"}
                lipColor={filterCount > 0 ? "#0060c0" : "#1f1f1e"}
                faceStyle={{ flex: 1, alignItems: "center", justifyContent: "center" }}
              >
                <Icon name="filters" size={22} color="#fff" />
              </Lip>
            )}
          </Pressable>
          {filterCount > 0 && !filterOpen && (
            <View
              pointerEvents="none"
              className="absolute -top-1.5 -right-1.5 h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FF375F] px-1"
            >
              <P className="text-[11px] text-white" fontFamily="Rubik-Bold">
                {filterCount}
              </P>
            </View>
          )}
        </View>
      </View>
      {filterCount > 0 && !covered && (
        <ActiveFilters
          filter={filter}
          onChange={next => startTransition(() => setFilter(next))}
          padTop={0}
        />
      )}
      {!trimmed && recentSearches.length > 0 && !covered && (
        // Tap a past search to run it again
        <View className="flex-row flex-wrap items-center gap-2">
          <Icon name="clock" size={16} color="#8e8e93" accessibilityLabel="Recent searches" />
          {recentSearches.map(search => (
            <Pressable
              key={search}
              accessibilityRole="button"
              accessibilityLabel={`Search ${search}`}
              onPress={() => setQuery(search)}
            >
              {({ pressed }) => (
                <View
                  className="rounded-[10px] px-2.5 py-1.5 bg-[#3a3a39]"
                  style={{ transform: [{ scale: pressed ? 0.95 : 1 }] }}
                >
                  <P className="text-[13px] text-[#E5E5E7]">{search}</P>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      )}
      {shortForms.length > 0 && !covered && (
        <View className="flex-row flex-wrap items-center gap-2">
          <P className="text-[13px] text-[#8e8e93]">Did you mean</P>
          {shortForms.map(({ short, long }) => (
            <Pressable
              key={short}
              accessibilityRole="button"
              accessibilityLabel={`Search ${long} instead of ${short}`}
              onPress={() => setQuery(q => spellOut(q, short))}
            >
              {({ pressed }) => (
                <View
                  className="flex-row items-center gap-1.5 rounded-[10px] px-2.5 py-1.5"
                  style={{
                    backgroundColor: "#0A84FF26",
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  }}
                >
                  <P className="text-[13px] text-[#8e8e93]" fontFamily="Rubik-SemiBold">
                    {short.toUpperCase()}
                  </P>
                  <Icon name="arrow-right" size={12} color="#8e8e93" />
                  <P className="text-[13px] text-[#5eb0ff]" fontFamily="Rubik-SemiBold">
                    {long}
                  </P>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      )}
      <SheetFlatList
        style={{ flex: 1 }}
        data={rows}
        keyExtractor={row => row.key}
        renderItem={({ item }) => renderRow(item)}
        initialNumToRender={FIRST_ROWS}
        maxToRenderPerBatch={FIRST_ROWS}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 2, paddingBottom: 24 }}
      />
      {filterOpen && (
        <ExerciseFilterPanel
          exercises={searched}
          filter={filter}
          background={background}
          onClose={next => {
            setFilterOpen(false);
            // The panel slides away at once; the list redraws after, at low priority
            startTransition(() => setFilter(next));
          }}
        />
      )}
      {info && (
        // Not keyed by the exercise: a step tapped on it swaps in place and keeps the page
        <ExerciseInfo
          exercise={info}
          all={exercises}
          onOpen={e => setInfoId(e.id)}
          added={onToggle ? added.has(info.id) : undefined}
          onToggle={
            toggle &&
            (() => {
              // Adding is what the info was opened for; back to the list to pick the next one
              if (allowRepeat && added.has(info.id)) change?.(info, false);
              else if (toggle(info)) closeInfo();
            })
          }
          onAddAnother={
            allowRepeat && change
              ? () => {
                  change(info, true);
                  closeInfo();
                }
              : undefined
          }
          onClose={() => setInfoId(null)}
          dismissRef={infoDismiss}
          background={background}
        />
      )}
      {askBand && (
        <AskSheet
          title="Which band?"
          body={`For every set of ${askBand.name}`}
          onCancel={() => setAskBand(null)}
        >
          <View className="gap-2">
            {activeBands.map(b => (
              <Pressable
                key={b.id}
                accessibilityRole="button"
                accessibilityLabel={`With ${b.name}`}
                onPress={() => {
                  const e = askBand;
                  setAskBand(null);
                  addPreset(e, b.id);
                }}
              >
                {({ pressed }) => (
                  <View
                    className="flex-row items-center rounded-xl bg-[#2c2c2b] px-3 py-3"
                    style={{ transform: [{ scale: pressed ? 0.97 : 1 }] }}
                  >
                    <BandChip band={b} />
                  </View>
                )}
              </Pressable>
            ))}
          </View>
        </AskSheet>
      )}
      {asking && change && (
        <AskSheet
          title={`${asking.name} is already in`}
          body={
            copies(asking.id) > 1
              ? `It's in ${copies(asking.id)} times.`
              : "Add it a second time, or take it out?"
          }
          onCancel={() => setAsking(null)}
        >
          <View className="gap-2">
            <RealButton
              variant="primary"
              icon="add"
              title="Add another"
              onPress={() => {
                change(asking, true);
                setAsking(null);
              }}
            />
            <RealButton
              variant="neutral"
              icon="remove"
              title={copies(asking.id) > 1 ? "Remove one" : "Remove"}
              onPress={() => {
                change(asking, false);
                setAsking(null);
              }}
            />
          </View>
        </AskSheet>
      )}
    </View>
  );
};
