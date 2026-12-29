import { format, startOfWeek, subDays } from "date-fns";
import { and, eq, gte, inArray, isNotNull, ne } from "drizzle-orm";
import { db } from "../../app/_layout";
import type { PlannedSession } from "../workout/progress/plannedVolume";
import { setWeight } from "../workout/progress/weeklyVolume";
import {
  eventsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";

const SKIPPED = new Set(["cancelled", "sick", "injured"]);

/**
 * Sets still to come, for the week card's planned tail: routine events from 8 days back on with
 * no workout yet (plannedByPattern picks this week's), each with its routine's sets, and each
 * workout in progress with its planned sets. An event marked Didn't train, Sick or Injured comes
 * back as `skipped`, for the advice (skippedByPattern). A day made up later the same week (the
 * routine trained on another day, which "Start now" puts on a new event) is left out. Warm-up section rows are left out, as the
 * progress history leaves them out of the done sets (loadProgressSets). The window is wide so a
 * cached result stays right when the day changes without a data change. An accessory row's sets
 * count half, as in the done sets (setWeight).
 */
export const loadPlannedSessions = async (): Promise<PlannedSession[]> => {
  const since = subDays(new Date(), 8).toISOString();
  const linked = db
    .select({ eventId: workoutsTable.eventId, status: workoutsTable.status })
    .from(workoutsTable)
    .where(isNotNull(workoutsTable.eventId))
    .all();
  // Marked Didn't train, Sick or Injured: the day won't happen, but the advice still counts its plan
  const off = new Set(linked.filter(r => SKIPPED.has(r.status)).map(r => r.eventId));
  const trained = new Set(linked.filter(r => !SKIPPED.has(r.status)).map(r => r.eventId));
  const all = db
    .select({
      id: eventsTable.id,
      start: eventsTable.start,
      presetId: eventsTable.presetId,
      title: eventsTable.title,
    })
    .from(eventsTable)
    .where(and(gte(eventsTable.start, since), isNotNull(eventsTable.presetId)))
    .all();
  const week = (iso: string) => startOfWeek(new Date(iso), { weekStartsOn: 1 }).getTime();
  const done = all.filter(e => trained.has(e.id));
  const madeUp = (e: (typeof all)[number]) =>
    done.some(
      d => d.presetId === e.presetId && d.start > e.start && week(d.start) === week(e.start)
    );
  const events = all.filter(e => !trained.has(e.id) && !madeUp(e));
  const presetIds = [...new Set(events.map(e => e.presetId as number))];
  const items = presetIds.length
    ? db
        .select({
          presetId: templateItemsTable.presetId,
          exerciseId: templateItemsTable.exerciseId,
          sets: templateItemsTable.sets,
          section: templateItemsTable.section,
        })
        .from(templateItemsTable)
        .where(
          and(
            inArray(templateItemsTable.presetId, presetIds),
            ne(templateItemsTable.section, "warmup")
          )
        )
        .all()
    : [];
  const out: PlannedSession[] = events.map(e => ({
    kind: "event",
    start: e.start,
    presetId: e.presetId,
    title: e.title,
    ...(off.has(e.id) ? { skipped: true } : {}),
    rows: items
      .filter(i => i.presetId === e.presetId)
      .map(i => ({ exerciseId: i.exerciseId, sets: i.sets * setWeight(i.section) })),
  }));

  const active = db
    .select({ id: workoutsTable.id, startedAt: workoutsTable.startedAt })
    .from(workoutsTable)
    .where(eq(workoutsTable.status, "active"))
    .all();
  if (!active.length) return out;
  const exercises = db
    .select({
      id: workoutExercisesTable.id,
      workoutId: workoutExercisesTable.workoutId,
      exerciseId: workoutExercisesTable.exerciseId,
      plannedSets: workoutExercisesTable.plannedSets,
      status: workoutExercisesTable.status,
      section: workoutExercisesTable.section,
    })
    .from(workoutExercisesTable)
    .where(
      and(
        inArray(
          workoutExercisesTable.workoutId,
          active.map(w => w.id)
        ),
        ne(workoutExercisesTable.section, "warmup")
      )
    )
    .all();
  const sets = exercises.length
    ? db
        .select({
          workoutExerciseId: workoutSetsTable.workoutExerciseId,
          skipped: workoutSetsTable.skipped,
        })
        .from(workoutSetsTable)
        .where(
          and(
            eq(workoutSetsTable.warmup, false),
            inArray(
              workoutSetsTable.workoutExerciseId,
              exercises.map(x => x.id)
            )
          )
        )
        .all()
    : [];
  for (const w of active) {
    out.push({
      kind: "active",
      start: w.startedAt,
      rows: exercises
        .filter(x => x.workoutId === w.id)
        .map(x => {
          const mine = sets.filter(s => s.workoutExerciseId === x.id);
          const done = mine.filter(s => !s.skipped).length;
          const skipped = mine.length - done;
          // Its done sets aren't in the history until the workout is finished, so they count here;
          // a set skipped this once is neither done nor planned
          const count = x.status === "skipped" ? done : Math.max(x.plannedSets - skipped, done);
          return { exerciseId: x.exerciseId, sets: count * setWeight(x.section) };
        }),
    });
  }
  return out;
};

/**
 * The yyyy-MM-dd days (local) with an event from 8 days back on, typed ("Run") or from a routine,
 * for the nudge's free day (isFreeDay). An event marked Didn't train, Sick or Injured leaves its
 * day free, as a skipped routine event does in loadPlannedSessions. Wide like that window, so a
 * cached result stays right when the day changes.
 */
export const loadEventDays = async (): Promise<Set<string>> => {
  const since = subDays(new Date(), 8).toISOString();
  const off = new Set(
    db
      .select({ eventId: workoutsTable.eventId, status: workoutsTable.status })
      .from(workoutsTable)
      .where(isNotNull(workoutsTable.eventId))
      .all()
      .filter(r => SKIPPED.has(r.status))
      .map(r => r.eventId)
  );
  return new Set(
    db
      .select({ id: eventsTable.id, start: eventsTable.start })
      .from(eventsTable)
      .where(gte(eventsTable.start, since))
      .all()
      .filter(e => !off.has(e.id))
      .map(e => format(new Date(e.start), "yyyy-MM-dd"))
  );
};
