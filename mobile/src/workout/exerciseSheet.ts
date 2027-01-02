import type { TodaySets } from "./progress/todayEstimate";

/** The exercise sheet's two pages: its how-to, and its progress */
export type ExerciseTab = "about" | "progress";

/** Where the exercise sheet was opened from */
export type ExerciseSheetEntry = "name" | "library" | "preset" | "group" | "warmup" | "chart";

/** The page a sheet opens on: Progress from a workout card's chart button, About everywhere else */
export const defaultTab = (entry: ExerciseSheetEntry): ExerciseTab =>
  entry === "chart" ? "progress" : "about";

/** How many past sessions the Progress page lists; the full page has the rest */
export const RECENT_SESSIONS = 5;

/**
 * Today's sets for the exercise on the sheet: the caller's own while it still shows the exercise
 * they belong to, else the running workout's (`published`), else none. A progression step tapped
 * on the sheet is another exercise, so the caller's sets no longer apply to it.
 */
export const todayFor = (
  shownId: string,
  given: { exerciseId: string; sets: TodaySets } | undefined,
  published: (exerciseId: string) => TodaySets | null
): TodaySets | null => (given?.exerciseId === shownId ? given.sets : published(shownId));

/** No finished session and nothing counted today: the Progress page shows its empty state */
export const noProgress = (pastSessions: number, todayValue: number | null) =>
  pastSessions === 0 && todayValue == null;
