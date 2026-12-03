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
import { parseAreas } from "../../db/exercises";
import { exerciseImageUri } from "../../db/exerciseImages";
import { type ExerciseKind, type Pattern, type SelectExercise } from "../../db/types";
import {
  activeFilterCount,
  matchesFilter,
  NO_FILTER,
  type ExerciseFilter,
} from "../../workout/exerciseFilter";
import { groupByPattern, searchExercises } from "../../workout/exerciseSearch";
import { exerciseInfo } from "../../db/exerciseInfo";
import { libraryPriority } from "../../db/seed/library";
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
import { SHEET_COLOR, SheetFlatList, SheetScrollView } from "../ui/Sheet";
import { ExerciseFilterPanel } from "./ExerciseFilterPanel";
import { Picture } from "./ExercisePicture";
import { ALSO_COLOR, BodyMap, JOINT_COLOR, MAIN_COLOR } from "./BodyMap";
import { MetaBadge, PatternTag, tint } from "./PatternTag";

// Drawing every card in the same frame the sheet opens drops the slide's frames and stalls the
// tap, and the library has hundreds of exercises: the list draws only the rows near the screen,
// starting with a few card rows.
const FIRST_ROWS = 6;

/** One row of the list: the create button, a section header, two cards side by side, or a note. */
type Row =
  | { type: "create"; key: string }
  | { type: "header"; key: string; label: string; color?: string; count?: number }
  | { type: "cards"; key: string; items: SelectExercise[] }
  | { type: "empty"; key: string };

const cardRows = (items: SelectExercise[], prefix: string): Row[] =>
  pairs(items).map(row => ({ type: "cards", key: `${prefix}:${row[0].id}`, items: row }));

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
  onToggle,
  onEdit,
  onPress,
}: {
  exercise: SelectExercise;
  /** Undefined when the picker doesn't add (the Exercises tab) */
  added?: boolean;
  onToggle?: (exercise: SelectExercise) => void;
  /** On a long press; tapping shows the details */
  onEdit?: (exercise: SelectExercise) => void;
  onPress: (exercise: SelectExercise) => void;
}) {
  return (
    <View
      className="flex-1 overflow-hidden rounded-2xl bg-[#262625]"
      style={{ ...cardLift, opacity: exercise.archived ? 0.5 : 1 }}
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
          <P className="text-[14px]" fontFamily="Rubik-Medium" numberOfLines={1}>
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
    </View>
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

/** The exercise's details: what tapping a card opens. */
const ExerciseInfo = ({
  exercise,
  added,
  onToggle,
  onClose,
  background,
}: {
  exercise: SelectExercise;
  added?: boolean;
  onToggle?: () => void;
  onClose: () => void;
  background: string;
}) => {
  const areas = parseAreas(exercise);
  const { muscles } = exerciseInfo(exercise);
  return (
    <View
      className="absolute inset-0"
      accessibilityViewIsModal
      style={{ zIndex: 10, backgroundColor: background }}
    >
      <SheetScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
        <View className="overflow-hidden rounded-2xl">
          <Picture exercise={exercise} height={200} />
          <CornerButton
            icon="close"
            label="Close"
            onPress={onClose}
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
        {onToggle && (
          <RealButton
            variant={added ? "neutral" : "primary"}
            icon={added ? "remove" : "add"}
            title={added ? "Remove" : "Add"}
            onPress={onToggle}
          />
        )}
      </SheetScrollView>
    </View>
  );
};

export const ExercisePicker = ({
  exercises,
  onEdit,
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
  /** Exercises already in the preset or workout; they show a ✓. */
  addedIds?: string[];
  /** The ＋/✓ button: `added` is true when the exercise should be added, false to remove it. */
  onToggle?: (exercise: SelectExercise, added: boolean) => void;
  /** Development builds only: offered when the search has no exact match; gets the typed name. */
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
  const [infoId, setInfoId] = useState<string | null>(null);

  // Back closes an open panel first, the way it would leave a page, before leaving the screen
  const closePanel = useCallback(() => {
    if (infoId) setInfoId(null);
    else if (filterOpen) setFilterOpen(false);
    else return false;
    return true;
  }, [infoId, filterOpen]);
  useEffect(() => {
    if (backRef) backRef.current = closePanel;
    const sub = BackHandler.addEventListener("hardwareBackPress", closePanel);
    return () => sub.remove();
  }, [backRef, closePanel]);

  const added = new Set(addedIds ?? []);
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
  // Only names the user can see count, so an archived exercise's name doesn't hide Create
  const exact = matches.some(e => e.name.toLowerCase() === trimmed.toLowerCase());
  // Sorting by name is slow on Hermes (localeCompare); only redo it when the matches change
  const groups = useMemo(() => groupByPattern(matches), [matches]);
  // Suggestions only while browsing; a search or filter is the user saying what they want
  const suggestions = useMemo(
    () =>
      suggestFor && !trimmed && filterCount === 0
        ? suggestExercises(suggestFor, exercises, addedIds ?? [])
        : [],
    [suggestFor, trimmed, filterCount, exercises, addedIds]
  );

  const toggle = onToggle && ((e: SelectExercise) => onToggle(e, !added.has(e.id)));
  const info = infoId ? exercises.find(e => e.id === infoId) : undefined;
  // Stable card callbacks that read the latest props, so memoised cards don't redraw
  const latest = useRef({ toggle, onEdit });
  latest.current = { toggle, onEdit };
  const cardToggle = useCallback((e: SelectExercise) => latest.current.toggle?.(e), []);
  const cardInfo = useCallback((e: SelectExercise) => setInfoId(e.id), []);
  const cardEdit = useCallback((e: SelectExercise) => latest.current.onEdit?.(e), []);
  const card = (e: SelectExercise) => (
    <ExerciseCard
      key={e.id}
      exercise={e}
      added={onToggle ? added.has(e.id) : undefined}
      onToggle={onToggle ? cardToggle : undefined}
      onEdit={onEdit ? cardEdit : undefined}
      onPress={cardInfo}
    />
  );

  const rows: Row[] = [
    // Users can't create exercises; the library's owner adds them from a development build
    ...(__DEV__ && trimmed && !exact ? [{ type: "create", key: "create" } as const] : []),
    ...(suggestions.length > 0
      ? [
          { type: "header", key: "suggested", label: `Suggested for ${suggestFor}` } as const,
          ...cardRows(suggestions, "suggested"),
        ]
      : []),
    ...(groups.length === 0 && (!trimmed || filterCount > 0)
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
            {row.items.map(card)}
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
            returnKeyType="search"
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
          exercise={info}
          added={onToggle ? added.has(info.id) : undefined}
          onToggle={toggle && (() => toggle(info))}
          onClose={() => setInfoId(null)}
          background={background}
        />
      )}
    </View>
  );
};
