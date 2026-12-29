import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, type ScrollViewInstance, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { P } from "../../src/components/P";
import { WatchOutCard } from "../../src/components/guardrails/WatchOutCard";
import { ProgressTabCard } from "../../src/components/achievements/ProgressTabCard";
import { ExerciseList } from "../../src/components/progress/ExerciseList";
import { BodyweightRow } from "../../src/components/progress/BodyweightRow";
import { GoalsCard } from "../../src/components/progress/GoalsCard";
import { GoalSheet as AchievementGoalSheet } from "../../src/components/achievements/GoalSheet";
import { TendonPlanSheet } from "../../src/components/workout/TendonPlanSheet";
import { NewPrCard } from "../../src/components/progress/NewPrCard";
import { StreakCard } from "../../src/components/progress/StreakCard";
import { RecordCards } from "../../src/components/progress/RecordCards";
import { NextWorkoutCard } from "../../src/components/progress/NextWorkoutCard";
import { WeekVolumeCard } from "../../src/components/progress/WeekVolumeCard";
import { CoachMark } from "../../src/components/hints/CoachMark";
import { useTour } from "../../src/components/hints/useTour";
import { HINTS, PROGRESS_TOUR } from "../../src/workout/hints";
import { type Toast, UNDO_MS, WorkoutToast } from "../../src/components/workout/WorkoutToast";
import {
  addSuggestedSets,
  removeSuggestedSets,
  undoSuggestedSets,
} from "../../src/db/weekSuggestions";
import { useBodyRows } from "../../src/hooks/useBodyRows";
import { useGuardrails } from "../../src/hooks/useGuardrails";
import { useNewPrContext } from "../../src/hooks/useNewPr";
import { useNextNudgeContext } from "../../src/hooks/useNextNudge";
import { useGoalRows } from "../../src/hooks/useGoalProgress";
import { useLoadPlans } from "../../src/hooks/useLoadPlans";
import { useProgress } from "../../src/hooks/useProgress";
import { useStartNextWorkout } from "../../src/hooks/useStartNextWorkout";
import { libraryLoadStep } from "../../src/db/seed/library";
import { loadStepFor } from "../../src/workout/loadCard";
import { lastWorkoutKg } from "../../src/workout/loadPlan";
import type { GoalRow } from "../../src/workout/goalProgress";
import { ymd } from "../../src/workout/guardrails/history";
import { mainLifts } from "../../src/workout/progress/mainLifts";
import type { Suggestion } from "../../src/workout/progress/weekSuggestions";

export default function ProgressScreen() {
  const { data } = useProgress();
  const guardrails = useGuardrails();
  const body = useBodyRows();
  const newPr = useNewPrContext();
  // Seeing the tab clears the dot; the card stays until ✕ (spec 1.4)
  useFocusEffect(useCallback(() => newPr?.markSeen(), [newPr?.markSeen]));
  const nudge = useNextNudgeContext();
  useFocusEffect(useCallback(() => nudge?.markSeen(), [nudge?.markSeen]));
  // The calendar banner and the notification open the tab at the Next workout card
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const [nextY, setNextY] = useState<number | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  // Where the exercise list starts in the scroll content
  const listY = useRef(0);
  const open = (exerciseId: string) =>
    router.push({ pathname: "/progress/[exerciseId]", params: { exerciseId } });
  // A new `now` only when the data or the day changes, so the cards below can be reused as they are
  const today = ymd(new Date());
  const now = useMemo(() => new Date(), [data, today]);
  const goals = useGoalRows(data, now);
  const plans = useLoadPlans();
  const [addingGoal, setAddingGoal] = useState(false);
  // The exercise whose plan sheet is open
  const [planFor, setPlanFor] = useState<string | null>(null);
  const openGoal = (row: GoalRow) => {
    if (row.kind === "goal")
      router.push({ pathname: "/achievements/[id]", params: { id: row.key } });
    // A reached plan is archived, so its sheet would offer a new one: its history is on the exercise's page
    else if (row.reachedAt) open(row.exerciseId);
    else setPlanFor(row.exerciseId);
  };
  const planExercise = planFor ? data?.exerciseRows.find(e => e.id === planFor) : undefined;
  const planSets = planFor && data ? data.sets.filter(s => s.exerciseId === planFor) : [];
  const main = useMemo(() => (data ? mainLifts(data.sets) : new Set<string>()), [data]);
  const highlight = newPr?.card?.workoutId ?? null;
  // The cards below the first screen mount a frame after the rest, so the tab shows sooner
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!data || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [data, ready]);
  // The Progress tour (roadmap 9 ②): balance, next workout, achievements, once there is a workout.
  // It keeps its coach marks inside the list, below the title and above the tab bar
  const window = useWindowDimensions();
  const focused = useIsFocused();
  const [listEdges, setListEdges] = useState<{ top: number; bottom: number } | null>(null);
  const scrollY = useRef(0);
  const tour = useTour(
    PROGRESS_TOUR,
    ready && focused && listEdges != null && !!data && data.sets.length > 0,
    dy => scroll.current?.scrollTo({ y: Math.max(0, scrollY.current + dy) }),
    listEdges ?? undefined
  );
  const { refs: tourRefs } = tour;
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
  // A second tap before the first Add has written would read the same template and add twice
  const adding = useRef(false);
  // Stable, so the memoised cards below don't rebuild when a toast shows
  const addSuggestion = useCallback(async (card: Suggestion, onUndone: () => void) => {
    if (!card.exercise || !card.routine || adding.current) return;
    adding.current = true;
    const { exercise, routine, n } = card;
    const remove = card.kind === "remove";
    let undo: Awaited<ReturnType<typeof addSuggestedSets>> | null;
    try {
      undo = remove
        ? await removeSuggestedSets(routine.id, exercise.id, n)
        : await addSuggestedSets(routine.id, exercise.id, n);
    } catch {
      undo = null;
    } finally {
      adding.current = false;
    }
    if (!undo) {
      // Bring the button back, so the user can try again
      onUndone();
      setToast({
        id: toastId.current++,
        title: remove ? "Couldn't remove" : "Couldn't add",
        detail: "Try again",
      });
      return;
    }
    const done = undo;
    setToast({
      id: toastId.current++,
      title: remove ? `Removed ${n} × ${exercise.name}` : `Added ${n} × ${exercise.name}`,
      detail: `${remove ? "from" : "to"} ${routine.title}`,
      ms: UNDO_MS,
      action: {
        label: "Undo",
        onPress: () => {
          try {
            undoSuggestedSets(done);
          } catch {
            setToast({ id: toastId.current++, title: "Couldn't undo", detail: "The sets stay" });
            return;
          }
          onUndone();
          setToast({ id: toastId.current++, title: "Undone", detail: "Back as it was" });
        },
      },
    });
  }, []);
  const startNext = useStartNextWorkout(() =>
    setToast({ id: toastId.current++, title: "Couldn't start", detail: "Try again" })
  );
  useEffect(() => {
    if (focus !== "next" || nextY == null) return;
    scroll.current?.scrollTo({ y: Math.max(0, nextY - 12) });
    // Once: coming back to the tab later shouldn't jump again
    router.setParams({ focus: undefined });
  }, [focus, nextY]);
  const watchOut = (
    <WatchOutCard
      watched={guardrails.data?.watched ?? []}
      onOpen={key => router.push({ pathname: "/progress/warning/[key]", params: { key } })}
      body={
        body
          ? {
              rows: body.rows,
              now: body.now,
              onOpen: key =>
                router.push({ pathname: "/progress/body/[spot]", params: { spot: key } }),
            }
          : undefined
      }
    />
  );

  // Built once per data change: a refocus that re-renders the screen (guardrails, body rows)
  // hands React the same elements, so these cards don't render again
  const records = useMemo(
    () =>
      data && (
        <RecordCards
          events={data.events}
          exercises={data.exercises}
          bandNames={data.bandNames}
          estimates={data.estimates}
          main={main}
          highlight={highlight}
          onOpen={open}
          onSeeAll={() => router.push("/progress/latest")}
        />
      ),
    // The highlight too, or the outline would outlive ✕
    [data, main, highlight]
  );
  const below = useMemo(
    () =>
      !data ? null : !ready ? (
        <BelowPlaceholder />
      ) : (
        <>
          <StreakCard
            workoutStarts={data.workoutStarts}
            illness={data.illness}
            away={data.away}
            now={now}
            onRecordPress={(from, to) =>
              router.push({
                pathname: "/progress/year",
                params: { from: from.toISOString(), to: to.toISOString() },
              })
            }
            onYear={() => router.push("/progress/year")}
          />
          <WeekVolumeCard
            sets={data.sets}
            exercises={data.exercises}
            credits={data.credits}
            now={now}
            routines={data.routines}
            planned={data.planned}
            onAdd={addSuggestion}
            balanceRef={tourRefs.balance}
          />
          <NextWorkoutCard
            sets={data.sets}
            exercises={data.exercises}
            credits={data.credits}
            routines={data.routines}
            planned={data.planned}
            now={now}
            onStart={startNext}
            onLayoutY={setNextY}
            targetRef={tourRefs.next}
          />
          <ProgressTabCard targetRef={tourRefs.achievements} />
          <View onLayout={e => (listY.current = e.nativeEvent.layout.y)}>
            <ExerciseList
              best={data.best}
              exercises={data.exercises}
              bandNames={data.bandNames}
              now={now}
              onOpen={open}
              // After the list's minHeight lands, so there is room to scroll that far
              onSearchFocus={() =>
                requestAnimationFrame(() => scroll.current?.scrollTo({ y: listY.current }))
              }
            />
          </View>
        </>
      ),
    [data, now, ready, addSuggestion, startNext, tourRefs]
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="px-4 pt-2 pb-3">
        <P className="text-[28px]" fontFamily="Rubik-SemiBold">
          Progress
        </P>
      </View>
      {data && data.sets.length === 0 ? (
        // Weigh-ins and body logs need no workout, so their sections show here too
        <View className="px-4 gap-3">
          <BodyweightRow />
          {goals.rows && (
            <GoalsCard rows={goals.rows} onOpen={openGoal} onAdd={() => setAddingGoal(true)} />
          )}
          <P className="text-[#a1a1a6]">Log a workout to see your progress here</P>
          {watchOut}
        </View>
      ) : data ? (
        <ScrollView
          ref={scroll}
          contentContainerClassName="px-4 pb-24 gap-3"
          keyboardShouldPersistTaps="handled"
          onLayout={() =>
            scroll.current?.measureInWindow((_x, y, _width, height) =>
              setListEdges({ top: y, bottom: window.height - y - height })
            )
          }
          onScroll={e => (scrollY.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={16}
          // A scroll by hand ends the tour without marking anything seen
          onScrollBeginDrag={tour.stop}
        >
          {newPr?.card && (
            <NewPrCard
              events={newPr.card.events}
              exercises={data.exercises}
              bandNames={data.bandNames}
              now={now}
              onOpen={open}
              onMore={() => router.push("/progress/latest")}
              onClose={() => newPr.dismiss(newPr.card!.workoutId)}
            />
          )}
          <BodyweightRow />
          {goals.rows && (
            <GoalsCard rows={goals.rows} onOpen={openGoal} onAdd={() => setAddingGoal(true)} />
          )}
          {watchOut}
          {records}
          {below}
        </ScrollView>
      ) : null}
      {addingGoal && data && (
        <AchievementGoalSheet
          exercises={data.exerciseRows}
          sets={data.sets}
          bands={data.bands}
          onClose={() => setAddingGoal(false)}
          onAdded={() => {
            setAddingGoal(false);
            goals.reload();
          }}
        />
      )}
      {planExercise && data && (
        <TendonPlanSheet
          exercise={planExercise}
          plan={plans.plans.get(planExercise.id)}
          startLoadKg={lastWorkoutKg(planSets)}
          defaultStepKg={loadStepFor(planExercise.loadStepKg, libraryLoadStep(planExercise.id))}
          history={planSets}
          bands={data.bands}
          onClose={() => setPlanFor(null)}
          onSaved={() => {
            setPlanFor(null);
            plans.reload();
            goals.reload();
          }}
        />
      )}
      {toast && (
        <WorkoutToast
          key={toast.id}
          toast={toast}
          onDone={() => setToast(t => (t?.id === toast.id ? null : t))}
        />
      )}
      {tour.step && tour.anchor && (
        <CoachMark
          key={tour.step}
          anchor={tour.anchor}
          title={HINTS[tour.step].title}
          body={HINTS[tour.step].body}
          icon={HINTS[tour.step].icon}
          step={{ at: PROGRESS_TOUR.indexOf(tour.step) + 1, of: PROGRESS_TOUR.length }}
          action={{ label: tour.step === "achievements" ? "Got it" : "Next", onPress: tour.next }}
          onClose={tour.close}
        />
      )}
    </SafeAreaView>
  );
}

/** Stands in for the streak, week volume, achievements and exercise list for their first frame */
const BelowPlaceholder = () => (
  <View className="gap-3">
    {PLACEHOLDER_HEIGHTS.map((h, i) => (
      <View key={i} className="rounded-2xl bg-[#1c1c1e]" style={{ height: h }} />
    ))}
  </View>
);

// Estimated (measure on a phone): streak, week volume with push/pull, achievements, then a
// screenful of the list
const PLACEHOLDER_HEIGHTS = [230, 380, 70, 600];
