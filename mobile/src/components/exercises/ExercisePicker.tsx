import Ionicons from "@expo/vector-icons/Ionicons";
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
import { parseAreas } from "../../db/exercises";
import { exerciseImageUri } from "../../db/exerciseImages";
import { type ExerciseKind, type Pattern, type SelectExercise } from "../../db/types";
import {
  activeFilterCount,
  matchesFilter,
  NO_FILTER,
  type ExerciseFilter,
} from "../../workout/exerciseFilter";
import {
  abbreviationsIn,
  groupByPattern,
  searchExercises,
  spellOut,
} from "../../workout/exerciseSearch";
import { exerciseInfo } from "../../db/exerciseInfo";
import { isCalisthenics, isPersonal, libraryPriority } from "../../db/seed/library";
import { suggestExercises } from "../../workout/exerciseSuggestions";
import {
  AREA_LABEL,
  KIND_SHORT,
  MUSCLE_LABEL,
  PATTERN_COLOR,
  PATTERN_LABEL,
} from "../../workout/labels";
import { P } from "../P";
import { Field } from "../ui/Field";
import { Lip } from "../ui/Lip";
import { cardLift, RealButton } from "../ui/RealButton";
import { SHEET_COLOR, SheetFlatList, SheetScrollView, useSheetLayer } from "../ui/Sheet";
import { laddersFor } from "../../workout/progressions";
import { RECENT_FOLDED, recentExercises } from "../../workout/recents";
import {
  getRecentExerciseIds,
  getRecentSearches,
  rememberExercise,
  rememberSearch,
} from "../../settings/pickerRecents";
import { ExerciseFilterPanel } from "./ExerciseFilterPanel";
import { ProgressionLadder } from "./ProgressionLadder";
import { Picture } from "./ExercisePicture";
import { ALSO_COLOR, BodyMap, JOINT_COLOR, MAIN_COLOR } from "./BodyMap";
import { MetaBadge, PatternTag, tint } from "./PatternTag";

// Drawing every card in the same frame the sheet opens drops the slide's frames and stalls the
// tap, and the library has hundreds of exercises: the list draws only the rows near the screen,
// starting with a few card rows.
const FIRST_ROWS = 6;
/** Chalk white, so the calisthenics header doesn't share a pattern's colour */
const CALISTHENICS_COLOR = "#E8E6DF";

/** One row of the list: the create button, a section header, two cards side by side, or a note. */
type Row =
  | { type: "create"; key: string }
  | { type: "header"; key: string; label: string; color?: string; count?: number }
  | { type: "cards"; key: string; items: SelectExercise[] }
  | { type: "empty"; key: string }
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

/** My exercises shows three rows of two before Show more */
const MINE_FOLDED = 6;
/** Suggestions show five rows of two before Show more */
const SUGGESTED_FOLDED = 10;

const pairs = <T,>(list: T[]) =>
  Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => list.slice(i * 2, i * 2 + 2));

const metaOf = (exercise: SelectExercise) => [
  KIND_SHORT[exercise.kind as ExerciseKind] ?? exercise.kind,
  exercise.loadStyle === "external" ? "Weighted" : "Bodyweight",
  ...(exercise.perSide ? ["Per side"] : []),
  ...(exercise.archived ? ["Archived"] : []),
];

/** A small RealButton (icon only, with its lip) pinned to a corner of the picture. */
const CornerButton = ({
  icon,
  label,
  onPress,
  variant,
  style,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  variant: "primary" | "success" | "neutral";
  style: object;
}) => (
  // The wrapper does the positioning: RealButton's className lands on its Pressable, where
  // NativeWind's style handling dropped absolute positioning before
  <View style={{ position: "absolute", ...style }}>
    <RealButton
      size="pillSm"
      variant={variant}
      icon={icon}
      accessibilityLabel={label}
      onPress={onPress}
    />
  </View>
);

/**
 * Development builds only: a camera on the exercises to film first (priority 1), until it has its
 * own photo. The rest wait their turn without a mark.
 */
const PriorityBadge = ({ exercise }: { exercise: SelectExercise }) => {
  if (!__DEV__ || libraryPriority(exercise.id) !== 1 || exerciseImageUri(exercise)) return null;
  return (
    <View
      accessibilityLabel="Film this one first"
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
      <Ionicons name="videocam" size={13} color="#FFD60A" />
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
        <Picture exercise={exercise} height={104} />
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
      <PriorityBadge exercise={exercise} />
      {onToggle && (
        <CornerButton
          icon={added ? "checkmark" : "add"}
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
const InfoHeading = ({ children, swatch }: { children: string; swatch?: string }) => (
  <View className="flex-row items-center gap-2">
    {swatch && <View className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: swatch }} />}
    <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{children}</P>
  </View>
);

/** Filled for main muscles and stressed areas, outlined for secondary muscles. */
const InfoPill = ({ label, color, filled }: { label: string; color: string; filled?: boolean }) => (
  <View
    className="h-7 justify-center rounded-full px-3"
    style={{
      backgroundColor: filled ? tint(color) : "transparent",
      borderWidth: 1,
      borderColor: filled ? "transparent" : tint(color, "88"),
    }}
  >
    <P className="text-[13px]" fontFamily="Rubik-Medium" style={{ color }}>
      {label}
    </P>
  </View>
);

/** A heading over numbered steps or bullet points; nothing when the list is empty */
const InfoList = ({
  title,
  items,
  numbered = false,
}: {
  title: string;
  items: string[];
  numbered?: boolean;
}) =>
  items.length === 0 ? null : (
    <View className="gap-1.5">
      <InfoHeading>{title}</InfoHeading>
      {items.map((item, i) => (
        <View key={i} className="flex-row gap-2">
          <P className="w-4 text-[14px] text-[#8e8e93]" fontFamily="Rubik-Medium">
            {numbered ? `${i + 1}.` : "•"}
          </P>
          <P className="flex-1 text-[14px] leading-5">{item}</P>
        </View>
      ))}
    </View>
  );

/** The exercise's details: what tapping a card opens. */
const ExerciseInfo = ({
  exercise,
  all,
  onOpen,
  added,
  onToggle,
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
  /** Once it has slid away */
  onClose: () => void;
  /** Set to "slide away, then close", for the picker's back button and Add */
  dismissRef: MutableRefObject<(() => void) | null>;
  background: string;
}) => {
  const areas = parseAreas(exercise);
  const { muscles, instructions, mistakes, benefits } = exerciseInfo(exercise);
  const ladders = useMemo(() => laddersFor(exercise, all), [exercise, all]);
  // In a sheet, a drag down slides this page off the list instead of closing the whole sheet
  const { style: slide, dismiss } = useSheetLayer(onClose);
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
      <SheetScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
        <View className="overflow-hidden rounded-2xl">
          <Picture exercise={exercise} height={200} />
          <CornerButton
            icon="close"
            label="Close"
            onPress={dismiss}
            variant="neutral"
            style={{ top: 10, right: 10 }}
          />
        </View>
        <P className="text-2xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
          {exercise.name}
        </P>
        <View className="flex-row flex-wrap gap-1.5">
          <PatternTag pattern={exercise.pattern as Pattern} />
          {metaOf(exercise).map(m => (
            <MetaBadge key={m} label={m} />
          ))}
        </View>
        {(muscles.primary.length > 0 || areas.length > 0) && (
          <BodyMap selected={muscles.primary} secondary={muscles.secondary} stressed={areas} />
        )}
        {muscles.primary.length > 0 && (
          <View className="gap-1.5">
            <InfoHeading swatch={MAIN_COLOR}>Main muscles</InfoHeading>
            <View className="flex-row flex-wrap gap-1.5">
              {muscles.primary.map(m => (
                <InfoPill key={m} label={MUSCLE_LABEL[m]} color={MAIN_COLOR} filled />
              ))}
            </View>
          </View>
        )}
        {muscles.secondary.length > 0 && (
          <View className="gap-1.5">
            <InfoHeading swatch={ALSO_COLOR}>Also works</InfoHeading>
            <View className="flex-row flex-wrap gap-1.5">
              {muscles.secondary.map(m => (
                <InfoPill key={m} label={MUSCLE_LABEL[m]} color={ALSO_COLOR} />
              ))}
            </View>
          </View>
        )}
        {areas.length > 0 && (
          <View className="gap-1.5">
            <InfoHeading swatch={JOINT_COLOR}>Stressed areas</InfoHeading>
            <View className="flex-row flex-wrap gap-1.5">
              {areas.map(a => (
                <InfoPill key={a} label={AREA_LABEL[a]} color={JOINT_COLOR} filled />
              ))}
            </View>
          </View>
        )}
        <InfoList title="How to do it" items={instructions} numbered />
        <InfoList title="Mistakes to avoid" items={mistakes} />
        <InfoList title="Benefits" items={benefits} />
        {ladders.map(ladder => (
          <View key={ladder.goal.id} className="gap-1.5">
            <InfoHeading>
              {ladder.goal.id === exercise.id ? "Progression" : `Toward ${ladder.goal.name}`}
            </InfoHeading>
            <P className="text-[13px] text-[#8e8e93]">
              {ladder.goal.id === exercise.id
                ? "Steps that lead up to it, easiest first."
                : "Each step is easier than the one below it. Move on when this one feels solid."}
            </P>
            <ProgressionLadder
              steps={ladder.steps}
              index={ladder.index}
              onPick={e => e.id !== exercise.id && onOpen(e)}
            />
          </View>
        ))}
        {onToggle && (
          <RealButton
            variant={added ? "neutral" : "primary"}
            icon={added ? "remove" : "add"}
            title={added ? "Remove" : "Add"}
            onPress={onToggle}
          />
        )}
      </SheetScrollView>
    </Animated.View>
  );
};

export const ExercisePicker = ({
  exercises,
  onEdit,
  canEdit = () => true,
  addedIds,
  onToggle,
  onCreate,
  suggestFor,
  includeArchived = false,
  background = SHEET_COLOR,
  backRef,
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
  /** Offered when the search has no exact match; gets the typed name. Saved as the user's own. */
  onCreate: (name: string) => void;
  /** A preset name; names the app knows (Push, Pull, Legs…) get a suggestions row. */
  suggestFor?: string;
  includeArchived?: boolean;
  /** What the picker sits on; the filter and info panels cover the list in this colour */
  background?: string;
  /**
   * Set to "close the open info or filter panel": true if one was open. For a screen's own back
   * button; Android's back button is handled here.
   */
  backRef?: MutableRefObject<(() => boolean) | null>;
}) => {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ExerciseFilter>({
    ...NO_FILTER,
    showArchived: includeArchived,
  });
  const [filterOpen, setFilterOpen] = useState(false);
  // What you added and searched for lately, so the usual picks are at the top
  const [recentIds, setRecentIds] = useState(getRecentExerciseIds);
  const [recentSearches, setRecentSearches] = useState(getRecentSearches);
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
  useEffect(() => {
    if (backRef) backRef.current = closePanel;
    const sub = BackHandler.addEventListener("hardwareBackPress", closePanel);
    return () => sub.remove();
  }, [backRef, closePanel]);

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
  // Archived exercises are left to the filter's "Show archived"
  const searched = useMemo(
    () => searchExercises(exercises, query, null, { includeArchived: true }),
    [exercises, query]
  );
  const matches = useMemo(
    () => searched.filter(e => matchesFilter(e, filter, exerciseInfo)),
    [searched, filter]
  );
  const filterCount = activeFilterCount(filter);
  const trimmed = query.trim();
  // "fl" could be many things; the user picks "front lever" instead of the search guessing
  const shortForms = abbreviationsIn(query);
  // Only names the user can see count, so an archived exercise's name doesn't hide Create
  const exact = matches.some(e => e.name.toLowerCase() === trimmed.toLowerCase());
  // Sorting by name is slow on Hermes (localeCompare); only redo it when the matches change
  // The user's own exercises get their own section at the top, so they're out of the groups
  const mine = useMemo(() => matches.filter(e => isPersonal(e.id)), [matches]);
  // Calisthenics comes next as one section (kept in pattern order inside), out of the pattern groups
  const { calisthenics, groups } = useMemo(() => {
    const library = matches.filter(e => !isPersonal(e.id));
    return {
      calisthenics: groupByPattern(library.filter(e => isCalisthenics(e.id))).flatMap(g => g.items),
      groups: groupByPattern(library.filter(e => !isCalisthenics(e.id))),
    };
  }, [matches]);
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
  const suggestions = useMemo(
    () =>
      suggestFor && !trimmed && filterCount === 0
        ? suggestExercises(suggestFor, exercises, hiddenKey ? hiddenKey.split(",") : [])
        : [],
    [suggestFor, trimmed, filterCount, exercises, hiddenKey]
  );

  const toggle =
    onToggle &&
    ((e: SelectExercise) => {
      const next = !added.has(e.id);
      setPending(p => new Map(p).set(e.id, next));
      if (next) {
        setRecentIds(rememberExercise(e.id));
        // A search that ended in an add is one worth offering again
        if (trimmed) setRecentSearches(rememberSearch(trimmed));
      }
      if (next && suggestions.some(s => s.id === e.id)) setLeaving(s => new Set(s).add(e.id));
      // After this frame, so the button changes before the save and reload start
      setTimeout(() => onToggle(e, next), 0);
      return next;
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
    ...(trimmed && !exact ? [{ type: "create", key: "create" } as const] : []),
    ...(recent.length > 0
      ? [
          { type: "header", key: "recent", label: "Recent" } as const,
          ...foldedRows(recent, "recent", RECENT_FOLDED, openSections.has("recent")),
        ]
      : []),
    ...(suggestions.length > 0
      ? [
          { type: "header", key: "suggested", label: `Suggested for ${suggestFor}` } as const,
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
            <Ionicons name={row.open ? "chevron-up" : "chevron-down"} size={15} color="#0A84FF" />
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
            placeholder={`Search ${exercises.length} exercises`}
            value={query}
            onChangeText={setQuery}
            onClear={() => setQuery("")}
            returnKeyType="search"
            onSubmitEditing={() => trimmed && setRecentSearches(rememberSearch(trimmed))}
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
                <Ionicons name="options-outline" size={22} color="#fff" />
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
      {!trimmed && recentSearches.length > 0 && !covered && (
        // Tap a past search to run it again
        <View className="flex-row flex-wrap items-center gap-2">
          <Ionicons
            name="time-outline"
            size={16}
            color="#8e8e93"
            accessibilityLabel="Recent searches"
          />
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
                  <Ionicons name="arrow-forward" size={12} color="#8e8e93" />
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
        <ExerciseInfo
          key={info.id}
          exercise={info}
          all={exercises}
          onOpen={e => setInfoId(e.id)}
          added={onToggle ? added.has(info.id) : undefined}
          onToggle={
            toggle &&
            (() => {
              // Adding is what the info was opened for; back to the list to pick the next one
              if (toggle(info)) closeInfo();
            })
          }
          onClose={() => setInfoId(null)}
          dismissRef={infoDismiss}
          background={background}
        />
      )}
    </View>
  );
};
