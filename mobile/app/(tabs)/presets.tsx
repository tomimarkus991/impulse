import { format, isToday } from "date-fns";
import { router, useFocusEffect, useIsFocused } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NewPresetForm } from "../../src/components/calendar/addSheet/AllPresetsView";
import { PresetName } from "../../src/components/presets/PresetEmoji";
import { AddFromCodeSheet } from "../../src/components/presets/AddFromCodeSheet";
import { HintMark } from "../../src/components/hints/CoachMark";
import { useHintScroll } from "../../src/components/hints/hintScroll";
import { useHint } from "../../src/components/hints/useHint";
import { HINTS } from "../../src/workout/hints";
import { Icon } from "../../src/components/ui/Icon";
import { P } from "../../src/components/P";
import { ExerciseLibrary } from "../../src/components/training/ExerciseLibrary";
import { GroupsPart } from "../../src/components/training/GroupsPart";
import { MobilityPart } from "../../src/components/training/MobilityPart";
import { RealButton } from "../../src/components/ui/RealButton";
import type { IconName } from "../../src/components/ui/Icon";
import { SlidingTabs } from "../../src/components/ui/SlidingTabs";
import { loadExercises } from "../../src/db/exercises";
import { createPreset, loadPresets } from "../../src/db/presets";
import { loadTemplateCounts } from "../../src/db/templates";
import { loadWeekActivity } from "../../src/db/workouts";
import type { SelectExercise, SelectPreset } from "../../src/db/types";
import { useEvent } from "../../src/hooks/EventContext";
import { otherPresets, pinnedPresets, visiblePresets } from "../../src/utils/presets";
import { DayMark, presetWeek } from "../../src/utils/presetWeek";
import { weekDays } from "../../src/utils/week";
import { allWorkoutsEmpty } from "../../src/workout/guideState";

type Part = "presets" | "exercises" | "groups" | "mobility";
const PARTS: { value: Part; label: string; icon: IconName }[] = [
  { value: "presets", label: "Presets", icon: "presets" },
  { value: "exercises", label: "Exercises", icon: "exercise" },
  { value: "groups", label: "Groups", icon: "group" },
  { value: "mobility", label: "Mobility", icon: "timer" },
];
/** Mobility's routines are ready-made: it has no New */
const NEW_LABEL: Record<Exclude<Part, "mobility">, string> = {
  presets: "New preset",
  exercises: "New exercise",
  groups: "New group",
};

const exerciseCount = (total: number) => `${total} exercise${total === 1 ? "" : "s"}`;

const DOT = 14;
const DOT_GAP = 6;
const TODAY = "#0A84FF";

/** One day of the strip: filled when trained, outlined when on the calendar, grey otherwise. */
const Dot = ({ mark, color, today }: { mark: DayMark; color: string; today: boolean }) => (
  <View
    className="items-center justify-center rounded-[6px]"
    style={{
      width: DOT + 4,
      height: DOT + 4,
      borderWidth: today ? 1.5 : 0,
      borderColor: TODAY,
    }}
  >
    <View
      className="rounded-[4px]"
      style={{
        width: DOT,
        height: DOT,
        backgroundColor: mark === "done" ? color : mark === "planned" ? "transparent" : "#2a2a29",
        borderWidth: mark === "planned" ? 2 : 0,
        borderColor: color,
      }}
    />
  </View>
);

const markLabel = (mark: DayMark) =>
  mark === "done" ? "trained" : mark === "planned" ? "planned" : null;

const PresetRow = ({
  preset,
  total,
  marks,
  days,
  todayIndex,
}: {
  preset: SelectPreset;
  total: number;
  marks: DayMark[];
  days: Date[];
  todayIndex: number;
}) => {
  const week = marks
    .map((m, i) => (markLabel(m) ? `${format(days[i], "EEEE")} ${markLabel(m)}` : null))
    .filter(Boolean)
    .join(", ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${preset.title}, ${total ? exerciseCount(total) : "no exercises yet"}${
        week ? `. This week: ${week}` : ""
      }`}
      onPress={() => router.push(`/presets/${preset.id}`)}
      className="flex-row items-center h-[60px] gap-3 border-b border-[#2a2a29]"
    >
      <View className="w-1.5 h-8 rounded-full" style={{ backgroundColor: preset.color }} />
      <View className="flex-1 min-w-0">
        <PresetName
          title={preset.title}
          emoji={preset.emoji}
          inline
          className="text-[17px]"
          fontFamily="Rubik-Medium"
          numberOfLines={1}
        />
        {total ? (
          <P className="text-[12px] text-[#8e8e93]">{exerciseCount(total)}</P>
        ) : (
          <P className="text-[12px] text-[#0A84FF]">＋ Add exercises</P>
        )}
      </View>
      <View className="flex-row" style={{ gap: DOT_GAP - 4 }}>
        {marks.map((mark, i) => (
          <Dot key={i} mark={mark} color={preset.color} today={i === todayIndex} />
        ))}
      </View>
    </Pressable>
  );
};

const LegendSwatch = ({ filled }: { filled: boolean }) => (
  <View
    className="rounded-[3px]"
    style={{
      width: 10,
      height: 10,
      backgroundColor: filled ? "#a1a1a6" : "transparent",
      borderWidth: filled ? 0 : 1.5,
      borderColor: "#a1a1a6",
    }}
  />
);

/** What the dots mean on the left, day letters over the dot columns on the right (today in blue). */
const DayHeader = ({ days, todayIndex }: { days: Date[]; todayIndex: number }) => (
  <View className="flex-row items-center justify-between pt-1 pb-1.5">
    <View className="flex-row items-center gap-3">
      <View className="flex-row items-center gap-1.5">
        <LegendSwatch filled />
        <P className="text-[11px] text-[#8e8e93]">Done</P>
      </View>
      <View className="flex-row items-center gap-1.5">
        <LegendSwatch filled={false} />
        <P className="text-[11px] text-[#8e8e93]">Planned</P>
      </View>
    </View>
    <View className="flex-row" style={{ gap: DOT_GAP - 4 }}>
      {days.map((d, i) => (
        <P
          key={i}
          className="text-[11px] text-center"
          fontFamily="Rubik-SemiBold"
          style={{ width: DOT + 4, color: i === todayIndex ? TODAY : "#6b6b6e" }}
        >
          {format(d, "EEEEE")}
        </P>
      ))}
    </View>
  </View>
);

export default function PresetsScreen() {
  // Shared with the add sheet, so a preset created here shows up there too
  const { presets, setPresets } = useEvent();
  const [counts, setCounts] = useState<Map<number, number>>(new Map());
  // The note below waits for the first count, or it would flash for everyone at each open
  const [countsLoaded, setCountsLoaded] = useState(false);
  const [activity, setActivity] = useState<Awaited<ReturnType<typeof loadWeekActivity>>>({
    events: [],
    workouts: [],
  });
  const days = weekDays(new Date());
  const todayIndex = days.findIndex(d => isToday(d));
  const [isCreating, setIsCreating] = useState(false);
  const [addingFromCode, setAddingFromCode] = useState(false);
  // The fromCode coach mark (roadmap 9 ②), inside the list: below the tabs, above the tab bar
  const window = useWindowDimensions();
  const focused = useIsFocused();
  const list = useRef<ScrollViewInstance>(null);
  const [listEdges, setListEdges] = useState<{ top: number; bottom: number } | null>(null);

  const reload = useCallback(async () => {
    const [nextPresets, nextCounts, nextActivity] = await Promise.all([
      loadPresets(),
      loadTemplateCounts(),
      loadWeekActivity(weekDays(new Date())),
    ]);
    setPresets(nextPresets);
    setCounts(nextCounts);
    setCountsLoaded(true);
    setActivity(nextActivity);
  }, [setPresets]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const [part, setPart] = useState<Part>("presets");
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const reloadExercises = useCallback(async () => setExercises(await loadExercises()), []);
  // Routine pages, group pages and workouts create exercises too
  useFocusEffect(
    useCallback(() => {
      reloadExercises();
    }, [reloadExercises])
  );
  const names = useMemo(() => new Map(exercises.map(e => [e.id, e.name])), [exercises]);
  const newExercise = useRef<(() => void) | null>(null);
  const newGroup = useRef<(() => void) | null>(null);
  const onNew = () => {
    if (part === "presets") setIsCreating(true);
    else if (part === "exercises") newExercise.current?.();
    else newGroup.current?.();
  };

  const visible = visiblePresets(presets);
  const ordered = [...pinnedPresets(visible), ...otherPresets(visible)];
  const week = presetWeek(days, ordered, activity.events, activity.workouts, new Date());
  const fromCodeHint = useHint(
    "fromCode",
    focused && part === "presets" && !addingFromCode && listEdges != null,
    listEdges ?? undefined
  );
  const { targetRef: fromCodeRef } = fromCodeHint;
  // A scroll hides it; once the list rests with the row fully on screen, it shows
  const fromCodeScroll = useHintScroll(fromCodeHint);
  // The empty-workouts note sits above the From code row: when it comes or goes, the row moves
  const emptyNote = countsLoaded && allWorkoutsEmpty(presets, counts);
  const { relayout: relayoutFromCode } = fromCodeHint;
  useEffect(() => {
    relayoutFromCode();
  }, [emptyNote, relayoutFromCode]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-row items-center justify-between px-5 pt-4 pb-2 min-h-[68px]">
        <P className="text-2xl" fontFamily="Rubik-SemiBold">
          Training
        </P>
        {part !== "mobility" && !(part === "presets" && isCreating) && (
          <RealButton
            size="pill"
            icon="add"
            title="New"
            accessibilityLabel={NEW_LABEL[part]}
            onPress={onNew}
          />
        )}
      </View>
      <View className="px-5 pt-1 pb-2">
        <SlidingTabs options={PARTS} value={part} onChange={setPart} fontSize={13} />
      </View>

      {part === "presets" && (
        <ScrollView
          ref={list}
          className="flex-1 px-5"
          keyboardShouldPersistTaps="handled"
          onLayout={() =>
            list.current?.measureInWindow((_x, y, _width, height) =>
              setListEdges({ top: y, bottom: window.height - y - height })
            )
          }
          {...fromCodeScroll.props}
        >
          {isCreating && (
            <View className="pt-2 pb-4">
              <NewPresetForm
                initialTitle=""
                onCancel={() => setIsCreating(false)}
                onCreate={async (title, color, emoji) => {
                  // All presets, archived too, so the new id never reuses an archived one
                  const preset = await createPreset(presets, { title, color, emoji });
                  setIsCreating(false);
                  await reload();
                  router.push(`/presets/${preset.id}`);
                }}
              />
            </View>
          )}

          {/* First workout guide: the starter presets stay empty until one is opened. Names none, so
            renamed or new presets don't make it wrong */}
          {emptyNote && (
            <View className="mt-1 mb-3 rounded-xl bg-[#1c1c1e] border-l-[3px] border-l-[#0A84FF] px-3 py-2.5">
              <P className="text-[14px] text-[#c7c7cc]">
                Each workout starts empty. Open one to add exercises. Rest marks a rest day on the
                calendar.
              </P>
            </View>
          )}
          {ordered.length > 0 && <DayHeader days={days} todayIndex={todayIndex} />}
          {ordered.map(preset => (
            <PresetRow
              key={preset.id}
              preset={preset}
              total={counts.get(preset.id) ?? 0}
              marks={week.get(preset.id) ?? []}
              days={days}
              todayIndex={todayIndex}
            />
          ))}

          {ordered.length === 0 && !isCreating && (
            <P className="pt-6 text-base text-center text-[#a1a1a6]">
              No presets yet. Tap New to make one.
            </P>
          )}

          {/* For a share link that didn't open the app (Send workouts) */}
          <Pressable
            ref={fromCodeRef}
            accessibilityRole="button"
            onPress={() => {
              fromCodeHint.close();
              setAddingFromCode(true);
            }}
            className="flex-row items-center h-[60px] gap-3 active:opacity-60"
          >
            <Icon name="download" size={20} color="#0A84FF" />
            <P className="text-[17px] text-[#0A84FF]" fontFamily="Rubik-Medium">
              Add from code
            </P>
          </Pressable>
          {/* A list copied from a post or a note, read into a routine */}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/paste-workout")}
            className="flex-row items-center h-[60px] gap-3 mb-6 active:opacity-60"
          >
            <Icon name="copy" size={20} color="#0A84FF" />
            <P className="text-[17px] text-[#0A84FF]" fontFamily="Rubik-Medium">
              Paste a workout
            </P>
          </Pressable>
        </ScrollView>
      )}
      {part === "exercises" && (
        <View className="flex-1 px-5 pt-1">
          <ExerciseLibrary exercises={exercises} reload={reloadExercises} newRef={newExercise} />
        </View>
      )}
      {part === "mobility" && <MobilityPart exercises={exercises} />}
      {part === "groups" && (
        <View className="flex-1 px-5 pt-1">
          <GroupsPart names={names} newRef={newGroup} />
        </View>
      )}
      {addingFromCode && <AddFromCodeSheet onClose={() => setAddingFromCode(false)} />}
      <HintMark
        id="fromCode"
        hint={fromCodeHint}
        title={HINTS.fromCode.title}
        body={HINTS.fromCode.body}
      />
    </SafeAreaView>
  );
}
