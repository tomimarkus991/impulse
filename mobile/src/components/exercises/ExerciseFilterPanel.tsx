import React, { memo, useCallback, useDeferredValue, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Switch, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeOut,
  LinearTransition,
  SlideInDown,
  SlideOutDown,
} from "react-native-reanimated";
import { exerciseInfo } from "../../db/exerciseInfo";
import {
  PATTERNS,
  type Area,
  type GlutePart,
  type ExerciseKind,
  type LoadStyle,
  type Muscle,
  type Pattern,
  type SelectExercise,
} from "../../db/types";
import {
  countBy,
  EQUIPMENT,
  equipmentGroup,
  matchesFilter,
  NO_FILTER,
  type Equipment,
  type ExerciseFilter,
  type Level,
} from "../../workout/exerciseFilter";
import {
  AREA_LABEL,
  GLUTE_PART_LABEL,
  KIND_SHORT,
  MUSCLE_LABEL,
  PATTERN_COLOR,
  PATTERN_LABEL,
} from "../../workout/labels";
import { P } from "../P";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { RollingNumber } from "../ui/RollingNumber";
import { showFilmingTools } from "../../utils/buildVariant";
import { SlidingTabs } from "../ui/SlidingTabs";
import { SheetScrollView } from "../ui/Sheet";
import { Icon, type IconName } from "../ui/Icon";
import { EquipmentIcon } from "./EquipmentIcon";
import { LevelBars } from "./LevelBars";
import { LabeledBody, type BodyMode, type BodySide } from "./LabeledBody";
import { toFilm } from "./toFilm";

type Tab = "pattern" | "muscles" | "equipment" | "more";
const TABS: { value: Tab; label: string }[] = [
  { value: "pattern", label: "Pattern" },
  { value: "muscles", label: "Muscles" },
  { value: "equipment", label: "Equipment" },
  { value: "more", label: "More" },
];

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  bodyweight: "Bodyweight",
  bands: "Bands",
  dumbbell: "Dumbbell",
  kettlebell: "Kettlebell",
  barbell: "Barbell",
  cable: "Cable",
  machine: "Machine",
  other: "Other",
};
export const LEVEL_LABEL: Record<Level, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  expert: "Expert",
  elite: "Elite",
};

const chunk = <T,>(list: readonly T[], size: number) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) =>
    list.slice(i * size, i * size + size)
  );

const toggle = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter(v => v !== value) : [...list, value];

const Heading = ({ children }: { children: string }) => (
  <P
    accessibilityRole="header"
    className="mt-4 mb-2 text-[12px] uppercase tracking-wider text-[#8e8e93]"
    fontFamily="Rubik-SemiBold"
  >
    {children}
  </P>
);

/** One choice out of a few, with "Any" first; shown as SlidingTabs. */
const AnyOf = <T extends string>({
  labels,
  value,
  onChange,
}: {
  labels: Record<T, string>;
  value: T | null;
  onChange: (value: T | null) => void;
}) => (
  <SlidingTabs
    options={[
      { value: "any", label: "Any" },
      ...(Object.keys(labels) as T[]).map(v => ({ value: v as string, label: labels[v] })),
    ]}
    value={value ?? "any"}
    onChange={v => onChange(v === "any" ? null : (v as T))}
  />
);

/** Each kind's icon, colour when picked, and a sample of what it logs, for first-timers */
const KIND_LOOK: Record<ExerciseKind, { icon: IconName; color: string; example: string }> = {
  reps: { icon: "refresh", color: "#30D158", example: "3 × 10" },
  time: { icon: "timer", color: "#64d2ff", example: "0:30" },
  duration: { icon: "clock", color: "#FFD60A", example: "20 min" },
  distance: { icon: "marker", color: "#FF9F0A", example: "5 km" },
};

/** A "Logged as" tile: the Pattern tile's lip, with an icon, a sample and a count. */
const KindTile = ({
  kind,
  count,
  selected,
  onPress,
}: {
  kind: ExerciseKind;
  count: number;
  selected: boolean;
  onPress: () => void;
}) => {
  const { icon, color, example } = KIND_LOOK[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Logged as ${KIND_SHORT[kind]}, for example ${example}, ${count} exercises`}
      accessibilityHint={selected ? "Shows every kind again" : undefined}
      onPress={onPress}
      style={{ flex: 1 }}
    >
      {({ pressed }) => (
        <Lip
          pressed={pressed}
          lip={4}
          sink={2}
          color={selected ? color : "#3a3a39"}
          lipColor={selected ? "rgba(0,0,0,0.35)" : "#1f1f1e"}
          radius={14}
          height={60}
          faceStyle={{
            flexDirection: "row",
            alignItems: "center",
            gap: 9,
            paddingHorizontal: 11,
          }}
        >
          {/* On a dark disc, so the icon keeps its colours on the picked tile's colour too */}
          <View className="items-center justify-center w-8 h-8 rounded-full bg-[#1f1f1e]">
            <Icon name={icon} size={20} />
          </View>
          <View className="flex-1">
            <P
              className="text-[14px]"
              fontFamily="Rubik-SemiBold"
              numberOfLines={1}
              style={{ color: selected ? "#111" : "#E5E5E7" }}
            >
              {KIND_SHORT[kind]}
            </P>
            <P
              className="text-[12px]"
              numberOfLines={1}
              style={{ color: selected ? "#111111aa" : "#8e8e93" }}
            >
              {`${example} · ${count} exercises`}
            </P>
          </View>
        </Lip>
      )}
    </Pressable>
  );
};

/**
 * A big pattern tile in the pattern's colour when picked, grey when not. Memoised with a stable
 * onPress, so a tap redraws only the tile it changes.
 */
const PatternTile = memo(function PatternTile({
  pattern,
  count,
  selected,
  onPress,
}: {
  pattern: Pattern;
  count: number;
  selected: boolean;
  onPress: (pattern: Pattern) => void;
}) {
  const label = PATTERN_LABEL[pattern];
  const color = PATTERN_COLOR[pattern];
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}, ${count} exercises`}
      onPress={() => onPress(pattern)}
      style={{ flex: 1 }}
    >
      {({ pressed }) => (
        <Lip
          pressed={pressed}
          lip={4}
          sink={2}
          color={selected ? color : "#3a3a39"}
          lipColor={selected ? "rgba(0,0,0,0.35)" : "#1f1f1e"}
          radius={14}
          height={60}
          faceStyle={{ justifyContent: "center", paddingHorizontal: 12 }}
        >
          <P
            className="text-[14px]"
            fontFamily="Rubik-SemiBold"
            numberOfLines={1}
            style={{ color: selected ? "#111" : "#E5E5E7" }}
          >
            {label}
          </P>
          <P className="text-[12px]" style={{ color: selected ? "#111111aa" : "#8e8e93" }}>
            {count} exercises
          </P>
        </Lip>
      )}
    </Pressable>
  );
});

/** An equipment tile: drawn icon, name and count; blue when picked. Same lip as PatternTile. */
const EquipmentTile = ({
  equipment,
  count,
  selected,
  onPress,
}: {
  equipment: Equipment;
  count: number;
  selected: boolean;
  onPress: () => void;
}) => {
  const label = EQUIPMENT_LABEL[equipment];
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}, ${count} exercises`}
      onPress={onPress}
      style={{ flex: 1 }}
    >
      {({ pressed }) => (
        <Lip
          pressed={pressed}
          lip={4}
          sink={2}
          color={selected ? "#0A84FF" : "#3a3a39"}
          lipColor={selected ? "#0060c0" : "#1f1f1e"}
          radius={14}
          height={68}
          faceStyle={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10 }}
        >
          <View
            className="h-11 w-11 items-center justify-center rounded-xl"
            style={{ backgroundColor: selected ? "#ffffff26" : "#2c2c2b" }}
          >
            <EquipmentIcon equipment={equipment} size={28} color={selected ? "#fff" : "#E5E5E7"} />
          </View>
          <View className="flex-1">
            <P
              className="text-[14px]"
              fontFamily="Rubik-SemiBold"
              numberOfLines={1}
              style={{ color: selected ? "#fff" : "#E5E5E7" }}
            >
              {label}
            </P>
            <P className="text-[12px]" style={{ color: selected ? "#ffffffbb" : "#8e8e93" }}>
              {count} exercises
            </P>
          </View>
        </Lip>
      )}
    </Pressable>
  );
};

type ActiveFilter = { id: string; label: string; remove: (f: ExerciseFilter) => ExerciseFilter };

/** Every filter that narrows the list, each with how to take it off. Show archived doesn't. */
const activeFilters = (f: ExerciseFilter): ActiveFilter[] => {
  const without =
    <K extends "patterns" | "muscles" | "gluteParts" | "equipment" | "avoid">(key: K, v: string) =>
    (g: ExerciseFilter) => ({ ...g, [key]: (g[key] as string[]).filter(x => x !== v) });
  return [
    ...f.patterns.map(v => ({
      id: `p:${v}`,
      label: PATTERN_LABEL[v],
      remove: without("patterns", v),
    })),
    ...f.muscles.map(v => ({
      id: `m:${v}`,
      label: MUSCLE_LABEL[v],
      // The glute parts only narrow glutes, so they go with it
      remove: (g: ExerciseFilter) => ({
        ...without("muscles", v)(g),
        ...(v === "glutes" && { gluteParts: [] }),
      }),
    })),
    ...(f.muscles.includes("glutes") ? f.gluteParts : []).map(v => ({
      id: `g:${v}`,
      label: GLUTE_PART_LABEL[v],
      remove: without("gluteParts", v),
    })),
    ...f.equipment.map(v => ({
      id: `e:${v}`,
      label: EQUIPMENT_LABEL[v],
      remove: without("equipment", v),
    })),
    ...f.avoid.map(v => ({
      id: `a:${v}`,
      label: `Go easy: ${AREA_LABEL[v]}`,
      remove: without("avoid", v),
    })),
    ...(f.kind
      ? [
          {
            id: "kind",
            label: KIND_SHORT[f.kind],
            remove: (g: ExerciseFilter) => ({ ...g, kind: null }),
          },
        ]
      : []),
    ...(f.load
      ? [
          {
            id: "load",
            label: f.load === "bodyweight" ? "Bodyweight load" : "Weighted",
            remove: (g: ExerciseFilter) => ({ ...g, load: null }),
          },
        ]
      : []),
    ...(f.level
      ? [
          {
            id: "level",
            label: LEVEL_LABEL[f.level],
            remove: (g: ExerciseFilter) => ({ ...g, level: null }),
          },
        ]
      : []),
    ...(f.perSideOnly
      ? [
          {
            id: "side",
            label: "One side at a time",
            remove: (g: ExerciseFilter) => ({ ...g, perSideOnly: false }),
          },
        ]
      : []),
    ...(f.mineOnly
      ? [
          {
            id: "mine",
            label: "My exercises",
            remove: (g: ExerciseFilter) => ({ ...g, mineOnly: false }),
          },
        ]
      : []),
    ...(f.warmupOnly
      ? [
          {
            id: "warmup",
            label: "Warm-up",
            remove: (g: ExerciseFilter) => ({ ...g, warmupOnly: false }),
          },
        ]
      : []),
    ...(f.toFilmOnly && showFilmingTools
      ? [
          {
            id: "film",
            label: "No picture",
            remove: (g: ExerciseFilter) => ({ ...g, toFilmOnly: false }),
          },
        ]
      : []),
  ];
};

/** The filters that are on, above the Show button; tapping one takes it off. */
const ActiveFilters = ({
  filter,
  onChange,
}: {
  filter: ExerciseFilter;
  onChange: (filter: ExerciseFilter) => void;
}) => {
  const active = activeFilters(filter);
  if (!active.length) return null;
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 6, paddingTop: 10, paddingBottom: 2 }}
      >
        {active.map(a => (
          <Animated.View
            key={a.id}
            entering={FadeIn.duration(150)}
            exiting={FadeOut.duration(120)}
            layout={LinearTransition.duration(180)}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${a.label}`}
              onPress={() => onChange(a.remove(filter))}
            >
              {({ pressed }) => (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    height: 30,
                    paddingLeft: 11,
                    paddingRight: 6,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: "#444",
                    backgroundColor: "#2c2c2b",
                    transform: [{ scale: pressed ? 0.92 : 1 }],
                  }}
                >
                  <P className="text-[13px]" fontFamily="Rubik-SemiBold">
                    {a.label}
                  </P>
                  <View className="h-[18px] w-[18px] items-center justify-center rounded-md bg-[#4a4a49]">
                    <P className="text-[13px] leading-[15px] text-[#ddd]">×</P>
                  </View>
                </View>
              )}
            </Pressable>
          </Animated.View>
        ))}
      </ScrollView>
    </Animated.View>
  );
};

/** A choice that would show no exercises is hidden, unless it's picked (so it can be unpicked). */
const worthShowing = <K extends string>(value: K, counts: Map<K, number>, picked: K[]) =>
  (counts.get(value) ?? 0) > 0 || picked.includes(value);

/**
 * The picker's filter: four tabs (pattern, muscles, equipment, more), drawn over the picker.
 * The list behind the panel follows when it closes; until then the bottom button shows how many
 * exercises the filter leaves.
 */
export const ExerciseFilterPanel = ({
  exercises,
  filter,
  onClose,
  background,
}: {
  /** The exercises to filter, already narrowed by the search */
  exercises: SelectExercise[];
  filter: ExerciseFilter;
  /** Gets the filter as the panel leaves it */
  onClose: (filter: ExerciseFilter) => void;
  /** Matches what the picker sits on, a sheet or the screen */
  background: string;
}) => {
  const [tab, setTab] = useState<Tab>("pattern");
  const [bodySide, setBodySide] = useState<BodySide>("front");
  const [bodyMode, setBodyMode] = useState<BodyMode>("muscles");
  // Like the tabs: the pill moves at once, the body follows at low priority
  const shownSide = useDeferredValue(bodySide);
  const shownMode = useDeferredValue(bodyMode);
  // The pill moves at once; the new tab's content (up to 170 ms to build) follows at low
  // priority, then slides in from the side the pill moved to
  const contentTab = useDeferredValue(tab);
  const slideFrom = useRef<"left" | "right" | null>(null);
  const changeTab = (next: Tab) => {
    const order = TABS.map(o => o.value);
    slideFrom.current = order.indexOf(next) > order.indexOf(tab) ? "right" : "left";
    setTab(next);
  };
  // The panel keeps its own copy, so a tap redraws only the panel: redrawing the list behind it
  // on every tap took half a second. The counts follow at low priority, after the tap shows.
  const [draft, setDraft] = useState(filter);
  const counted = useDeferredValue(draft);
  const close = () => onClose(draft);
  const latest = useRef(draft);
  latest.current = draft;
  const togglePattern = useCallback(
    (p: Pattern) => setDraft({ ...latest.current, patterns: toggle(latest.current.patterns, p) }),
    []
  );
  const toggleMuscle = useCallback((m: Muscle) => {
    const muscles = toggle(latest.current.muscles, m);
    // The glute parts only narrow glutes, so they go with it
    const gluteParts = muscles.includes("glutes") ? latest.current.gluteParts : [];
    setDraft({ ...latest.current, muscles, gluteParts });
  }, []);
  const toggleGlutePart = useCallback(
    (p: GlutePart) =>
      setDraft({ ...latest.current, gluteParts: toggle(latest.current.gluteParts, p) }),
    []
  );
  const toggleArea = useCallback(
    (a: Area) => setDraft({ ...latest.current, avoid: toggle(latest.current.avoid, a) }),
    []
  );
  const set = (patch: Partial<ExerciseFilter>) => setDraft({ ...draft, ...patch });
  const shown = useMemo(
    () => exercises.filter(e => matchesFilter(e, counted, exerciseInfo, undefined, toFilm)).length,
    [exercises, counted]
  );
  // Only the open tab's counts
  const patternCounts = useMemo(
    () =>
      contentTab === "pattern"
        ? countBy(exercises, counted, exerciseInfo, "patterns", e => e.pattern, toFilm)
        : new Map<string, number>(),
    [contentTab, exercises, counted]
  );
  const muscleCounts = useMemo(
    () =>
      contentTab === "muscles"
        ? countBy(
            exercises,
            counted,
            exerciseInfo,
            "muscles",
            (_, i) => (i ? i.muscles.primary : null),
            toFilm
          )
        : new Map<string, number>(),
    [contentTab, exercises, counted]
  );
  // How many of the glute exercises work each part, with the other filters kept
  const gluteCounts = useMemo(
    () =>
      contentTab === "muscles" && counted.muscles.includes("glutes")
        ? countBy(
            exercises,
            counted,
            exerciseInfo,
            "muscles",
            (_, i) => (i?.muscles.primary.includes("glutes") ? i.gluteParts : null),
            toFilm
          )
        : new Map<string, number>(),
    [contentTab, exercises, counted]
  );
  const equipmentCounts = useMemo(
    () =>
      contentTab === "equipment"
        ? countBy(
            exercises,
            counted,
            exerciseInfo,
            "equipment",
            (_, i) => (i ? equipmentGroup(i.equipment) : null),
            toFilm
          )
        : new Map<string, number>(),
    [contentTab, exercises, counted]
  );

  const kindCounts = useMemo(
    () =>
      contentTab === "more"
        ? countBy(exercises, counted, exerciseInfo, "kind", e => e.kind as ExerciseKind, toFilm)
        : new Map<string, number>(),
    [contentTab, exercises, counted]
  );
  const levelCounts = useMemo(
    () =>
      contentTab === "more"
        ? countBy(exercises, counted, exerciseInfo, "level", (_, i) => i?.level ?? null, toFilm)
        : new Map<string, number>(),
    [contentTab, exercises, counted]
  );
  // How many the "No picture" switch would show, with the other filters kept
  const toFilmCount = useMemo(
    () =>
      contentTab === "more" && toFilm
        ? (countBy(
            exercises,
            counted,
            exerciseInfo,
            "toFilmOnly",
            e => (toFilm?.(e) ? "film" : null),
            toFilm
          ).get("film") ?? 0)
        : 0,
    [contentTab, exercises, counted]
  );

  // Built once per change, so the quick redraw that moves the pill doesn't rebuild it
  const content = useMemo(
    () => (
      <>
        {contentTab === "pattern" && (
          <View className="mt-3 gap-2.5">
            {Array.from({ length: Math.ceil(PATTERNS.length / 2) }, (_, i) =>
              PATTERNS.slice(i * 2, i * 2 + 2)
            ).map(row => (
              <View key={row[0]} className="flex-row gap-2.5">
                {row.map(p => (
                  <PatternTile
                    key={p}
                    pattern={p}
                    count={patternCounts.get(p) ?? 0}
                    selected={draft.patterns.includes(p)}
                    onPress={togglePattern}
                  />
                ))}
                {row.length === 1 && <View className="flex-1" />}
              </View>
            ))}
          </View>
        )}
        {contentTab === "muscles" && (
          <View className="mt-3 gap-3">
            <View className="flex-row gap-2">
              <View className="flex-1">
                <SlidingTabs
                  options={[
                    { value: "front", label: "Front" },
                    { value: "back", label: "Back" },
                  ]}
                  value={bodySide}
                  onChange={setBodySide}
                  fontSize={13}
                />
              </View>
              <View className="flex-1">
                <SlidingTabs
                  options={[
                    { value: "muscles", label: "Train" },
                    { value: "joints", label: "Go easy" },
                  ]}
                  value={bodyMode}
                  onChange={setBodyMode}
                  fontSize={13}
                />
              </View>
            </View>
            {shownMode === "joints" && (
              <P className="text-[12px] text-[#8e8e93]">
                Hides exercises that load the joints you pick
              </P>
            )}
            <LabeledBody
              side={shownSide}
              mode={shownMode}
              muscles={draft.muscles}
              areas={draft.avoid}
              muscleCounts={muscleCounts}
              onToggleMuscle={toggleMuscle}
              onToggleArea={toggleArea}
              gluteParts={draft.gluteParts}
              gluteCounts={gluteCounts}
              onToggleGlutePart={toggleGlutePart}
            />
          </View>
        )}
        {contentTab === "equipment" && (
          <View className="mt-3 gap-2.5">
            {chunk(
              EQUIPMENT.filter(e => worthShowing(e, equipmentCounts, draft.equipment)),
              2
            ).map(row => (
              <View key={row[0]} className="flex-row gap-2.5">
                {row.map(e => (
                  <EquipmentTile
                    key={e}
                    equipment={e}
                    count={equipmentCounts.get(e) ?? 0}
                    selected={draft.equipment.includes(e)}
                    onPress={() => set({ equipment: toggle(draft.equipment, e) })}
                  />
                ))}
                {row.length === 1 && <View className="flex-1" />}
              </View>
            ))}
          </View>
        )}
        {contentTab === "more" && (
          <View>
            <Heading>Logged as</Heading>
            <View className="gap-2.5">
              {chunk(Object.keys(KIND_SHORT) as ExerciseKind[], 2).map(row => (
                <View key={row[0]} className="flex-row gap-2.5">
                  {row.map(k => (
                    <KindTile
                      key={k}
                      kind={k}
                      count={kindCounts.get(k) ?? 0}
                      selected={draft.kind === k}
                      // The picked tile again clears it: any kind
                      onPress={() => set({ kind: draft.kind === k ? null : k })}
                    />
                  ))}
                </View>
              ))}
            </View>
            <Heading>Load</Heading>
            <AnyOf
              labels={
                { bodyweight: "Bodyweight", external: "Weighted" } as Record<LoadStyle, string>
              }
              value={draft.load}
              onChange={(load: LoadStyle | null) => set({ load })}
            />
            <Heading>Level</Heading>
            <LevelBars
              value={draft.level}
              counts={levelCounts}
              onChange={level => set({ level })}
            />
            <Heading>Other</Heading>
            {(
              [
                ...(showFilmingTools
                  ? [["toFilmOnly", `No picture · ${toFilmCount}`] as const]
                  : []),
                ["warmupOnly", "Warm-up exercises only"],
                ["mineOnly", "My exercises only"],
                ["perSideOnly", "One side at a time only"],
                ["showArchived", "Show archived"],
              ] as const
            ).map(([key, label]) => (
              <View
                key={key}
                className="flex-row items-center justify-between border-b border-[#2e2e2d] py-2.5"
              >
                <View className="flex-row items-center gap-2">
                  {key === "toFilmOnly" && <Icon name="video" size={18} />}
                  <P className="text-[15px]">{label}</P>
                </View>
                <Switch
                  accessibilityLabel={
                    key === "toFilmOnly" ? `No picture, ${toFilmCount} exercises` : label
                  }
                  value={draft[key]}
                  onValueChange={v => set({ [key]: v })}
                  trackColor={{ true: "#30D158", false: "#3a3a39" }}
                />
              </View>
            ))}
          </View>
        )}
      </>
    ),
    // `set` reads draft, and the counts follow it
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      contentTab,
      draft,
      patternCounts,
      muscleCounts,
      gluteCounts,
      equipmentCounts,
      levelCounts,
      toFilmCount,
      togglePattern,
      toggleMuscle,
      toggleGlutePart,
      toggleArea,
      bodySide,
      bodyMode,
      shownSide,
      shownMode,
    ]
  );

  return (
    <Animated.View
      accessibilityViewIsModal
      entering={SlideInDown.duration(280).easing(Easing.out(Easing.cubic))}
      exiting={SlideOutDown.duration(200).easing(Easing.in(Easing.cubic))}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: background,
        zIndex: 10,
      }}
    >
      <View className="flex-row items-center justify-between pb-3">
        <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
          Filter
        </P>
        <RealButton
          size="pillSm"
          variant="neutral"
          icon="close"
          accessibilityLabel="Close filter"
          onPress={close}
        />
      </View>
      <SlidingTabs options={TABS} value={tab} onChange={changeTab} fontSize={13.5} />
      <SheetScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 16, paddingTop: 4 }}
      >
        <Animated.View
          key={contentTab}
          entering={
            slideFrom.current == null
              ? undefined
              : (slideFrom.current === "right" ? FadeInRight : FadeInLeft).duration(220)
          }
        >
          {content}
        </Animated.View>
      </SheetScrollView>
      <ActiveFilters filter={draft} onChange={setDraft} />
      <View className="flex-row gap-2.5 pt-2 pb-4">
        <RealButton
          variant="neutral"
          title="Clear"
          onPress={() => setDraft({ ...NO_FILTER, showArchived: draft.showArchived })}
        />
        <RealButton
          className="flex-1"
          accessibilityLabel={shown === 1 ? "Show 1 exercise" : `Show ${shown} exercises`}
          onPress={close}
        >
          <View className="flex-row items-center">
            <P className="text-base text-white" fontFamily="Rubik-SemiBold">
              Show{" "}
            </P>
            <RollingNumber value={String(shown)} distance={10}>
              {v => (
                <P
                  className="text-base text-white"
                  fontFamily="Rubik-SemiBold"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {v}
                </P>
              )}
            </RollingNumber>
            <P className="text-base text-white" fontFamily="Rubik-SemiBold">
              {shown === 1 ? " exercise" : " exercises"}
            </P>
          </View>
        </RealButton>
      </View>
    </Animated.View>
  );
};
