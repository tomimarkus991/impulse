import { router } from "expo-router";
import React, { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { SelectExercise } from "../../db/types";
import {
  defaultTab,
  todayFor,
  type ExerciseSheetEntry,
  type ExerciseTab,
} from "../../workout/exerciseSheet";
import { publishedToday, type TodaySets } from "../../workout/progress/todayEstimate";
import { ExerciseProgressPanel } from "../progress/ExerciseProgressPanel";
import { RealButton } from "../ui/RealButton";
import { Sheet, SheetScrollView } from "../ui/Sheet";
import { SlidingTabs } from "../ui/SlidingTabs";
import { ExerciseDetails } from "./ExerciseInfo";

const TABS: { value: ExerciseTab; label: string }[] = [
  { value: "about", label: "About" },
  { value: "progress", label: "Progress" },
];

/** Opens an exercise's full progress page, a route of its own */
export const openFullProgress = (exerciseId: string) =>
  router.push({ pathname: "/progress/[exerciseId]", params: { exerciseId } });

/**
 * An exercise's two pages, About (its details) and Progress, under a pinned row with the tabs and
 * Close; the page below scrolls. Fills its parent: the exercise sheet, or a panel laid over a
 * list in a sheet (the picker's info). A progression step tapped on About swaps the exercise in
 * place (`onOpen`) and keeps the page.
 */
export const ExercisePages = ({
  exercise,
  all,
  initialTab,
  onOpen,
  onClose,
  today,
  goal,
  onFullPage,
  aboutFooter,
}: {
  exercise: SelectExercise;
  /** Every exercise, to find the steps it belongs to */
  all: SelectExercise[];
  initialTab: ExerciseTab;
  /** Shows another exercise in place (a step on its progression) */
  onOpen: (exercise: SelectExercise) => void;
  onClose: () => void;
  /** The caller's own sets of today for one exercise, e.g. a workout card's */
  today?: { exerciseId: string; sets: TodaySets };
  /** The card's top rep target, drawn on the reps bars */
  goal?: number | null;
  /** Opens the full progress page; no link without it (a route would open behind a sheet) */
  onFullPage?: (exerciseId: string) => void;
  /** Under the details on About, e.g. the picker's Add */
  aboutFooter?: ReactNode;
}) => {
  const [tab, setTab] = useState(initialTab);
  return (
    <View className="flex-1">
      <View className="flex-row items-center gap-3 pb-3">
        <View className="flex-1">
          <SlidingTabs options={TABS} value={tab} onChange={setTab} />
        </View>
        <RealButton
          size="pillSm"
          variant="neutral"
          icon="close"
          accessibilityLabel="Close"
          onPress={onClose}
        />
      </View>
      {/* Keyed, so another exercise or page starts at the top */}
      <SheetScrollView
        key={`${exercise.id}-${tab}`}
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 14, paddingBottom: 24 }}
      >
        {tab === "about" ? (
          <>
            <ExerciseDetails exercise={exercise} all={all} onOpen={onOpen} />
            {aboutFooter}
          </>
        ) : (
          <ExerciseProgressPanel
            exerciseId={exercise.id}
            today={todayFor(exercise.id, today, publishedToday)}
            goal={today?.exerciseId === exercise.id ? goal : null}
            onFullPage={onFullPage && (() => onFullPage(exercise.id))}
          />
        )}
      </SheetScrollView>
    </View>
  );
};

/**
 * The exercise sheet: an exercise's About and Progress pages in a tall sheet. `entry` picks the
 * page it opens on. `top` sits above the tabs, e.g. the workout's rest countdown.
 */
export const ExerciseSheet = ({
  exercise,
  all,
  entry,
  onClose,
  top,
  today,
  goal,
  fullPage = true,
}: {
  exercise: SelectExercise;
  all: SelectExercise[];
  entry: ExerciseSheetEntry;
  onClose: () => void;
  top?: ReactNode;
  /** The caller's own sets of today, e.g. a workout card's; else the running workout's */
  today?: TodaySets;
  /** The card's top rep target, drawn on the reps bars */
  goal?: number | null;
  /** False hides the link to the full progress page, where leaving the screen would cost (a timer) */
  fullPage?: boolean;
}) => {
  const [shown, setShown] = useState(exercise);
  return (
    <Sheet visible onClose={onClose} tall fill>
      {top}
      <ExercisePages
        exercise={shown}
        all={all}
        initialTab={defaultTab(entry)}
        onOpen={setShown}
        onClose={onClose}
        today={today && { exerciseId: exercise.id, sets: today }}
        goal={goal}
        onFullPage={
          fullPage
            ? id => {
                // The sheet is a Modal: it closes first, or the page would open behind it
                onClose();
                openFullProgress(id);
              }
            : undefined
        }
      />
    </Sheet>
  );
};
