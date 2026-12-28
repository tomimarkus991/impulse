import { and, asc, eq, isNotNull, lt, ne } from "drizzle-orm";
import { db } from "../../app/_layout";
import type { LastEvents, PresetSets } from "../workout/goalDraft";
import { eventsTable, exercisesTable, templateItemsTable } from "./schema";
import type { Pattern } from "./types";

/**
 * What the goal draft needs beyond the drafts themselves: each routine's working sets per pattern
 * (warm-up rows left out, as loadPlannedSessions does) and its latest event before `weekStart`, not
 * a trip or busy one, for its usual time. Events tied to a routine only by title aren't found.
 */
export const loadGoalDraftData = async (weekStart: Date) => {
  const items = await db
    .select({
      presetId: templateItemsTable.presetId,
      sets: templateItemsTable.sets,
      pattern: exercisesTable.pattern,
    })
    .from(templateItemsTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
    .where(ne(templateItemsTable.section, "warmup"));
  const presetSets: PresetSets = new Map();
  for (const i of items) {
    const byPattern = presetSets.get(i.presetId) ?? new Map<Pattern, number>();
    const p = i.pattern as Pattern;
    byPattern.set(p, (byPattern.get(p) ?? 0) + i.sets);
    presetSets.set(i.presetId, byPattern);
  }

  const events = await db
    .select({
      presetId: eventsTable.presetId,
      start: eventsTable.start,
      end: eventsTable.end,
      trip: eventsTable.trip,
      busy: eventsTable.busy,
    })
    .from(eventsTable)
    .where(and(isNotNull(eventsTable.presetId), lt(eventsTable.start, weekStart.toISOString())))
    .orderBy(asc(eventsTable.start));
  const lastEvents: LastEvents = new Map();
  // Oldest first, so each routine ends on its latest
  for (const e of events) {
    if (e.trip || e.busy || e.presetId == null) continue;
    lastEvents.set(e.presetId, { start: e.start, end: e.end });
  }
  return { presetSets, lastEvents };
};
