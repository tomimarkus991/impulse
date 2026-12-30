import { isSplitSession } from "../workout/pauseSummary";
import type { Outcome } from "../workout/eventOutcome";
import { add, format } from "date-fns";
import { and, asc, desc, eq, inArray, isNotNull, ne, or } from "drizzle-orm";
import { db } from "../../app/_layout";
import { onDataChanged } from "../data/onDataChanged";
import { bumpDataVersion } from "./dataVersion";
import { markDataChanged } from "../sync/upload";
import { pickLastEntry } from "../workout/ghostValues";
import { DEFAULT_REST_SEC } from "../workout/restInput";
import { closedPauseMs, resumeChanges } from "../workout/pause";
import { readinessByEvent } from "../workout/readiness";
import { rpeByEvent } from "../workout/rpe";
import {
  parsePlannedDrafts,
  plannedStylesText,
  withPlannedDraft,
  withPlannedSettings,
} from "../workout/plannedDrafts";
import {
  currentValues,
  parseSetSettings,
  serializeSetSettings,
  type SetSettings,
} from "../workout/settings";
import { exerciseSettings } from "./exerciseSettings";
import { setBandsText } from "../workout/setBands";
import { planFromTemplate } from "../workout/planWorkout";
import { isActivity, loggedSeconds } from "../workout/activityClock";
import { runDraft } from "../workout/run";
import { splitForStep } from "../workout/changeStep";
import { planSwap, type Swap } from "../workout/swapExercise";
import { startBodyweight } from "../measure/rules";
import { startTarget } from "../workout/startTarget";
import { todaysOpenEvent } from "../workout/todaysEvent";
import {
  parseSetTags,
  SetTags,
  serializeSetTags,
  type StyleTag,
  tagsOnConfirm,
  withStyle,
} from "../workout/setTags";
import { DiffLine, toSkip } from "../workout/templateDiff";
import { totalKg } from "../workout/totalKg";
import { endLoneSupersets } from "./supersets";
import { groupsInRoutineTx, syncGroupsTx, updateRoutineRowTx } from "./exerciseGroups";
import { insertWarmupRowsTx } from "./warmupRows";
import { applyGuardrailFixes } from "./guardrails";
import { routineCounts } from "../workout/guardrails/storeHelpers";
import type { HistoryEntry, SetDraft } from "../workout/types";
import { restsBefore, workStyles } from "../workout/vsLast";
import { newId } from "./ids";
import {
  deletePainForSets,
  deleteSkipPain,
  loadPainForSets,
  loadSetSkips,
  loadSkipPain,
  replaceSetPain,
  replaceSkippedSetPain,
  replaceSkipPain,
} from "./pain";
import type { PainEntry, SkipPain } from "../workout/pain";
import {
  eventsTable,
  exerciseGroupItemTable,
  exercisesTable,
  painTable,
  templateItemsTable,
  weighInTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";
import type {
  BandUse,
  ExerciseKind,
  LoadStyle,
  Section,
  SelectEvent,
  SelectExercise,
  SelectPain,
  SelectPreset,
  SelectWorkout,
  SelectWorkoutExercise,
  SelectWorkoutSet,
  SelectWorkoutSetSegment,
} from "./types";

export type LoggedSet = SelectWorkoutSet & {
  segments: SelectWorkoutSetSegment[];
  /** Where it hurt, from the pain table */
  pain: PainEntry[];
  /** A skipped set's reason and spots, from the pain table; null when none */
  skipPain: SkipPain | null;
};
export type SessionExercise = SelectWorkoutExercise & {
  exercise: SelectExercise;
  sets: LoggedSet[];
  /** The spots it was skipped for today, from the pain table; null when none */
  skipPain: SkipPain | null;
};
export type SessionDetail = { workout: SelectWorkout; exercises: SessionExercise[] };

const toDraft = (s: LoggedSet): SetDraft => ({
  warmup: s.warmup,
  ...(parseSetSettings(s.settings) ? { settings: parseSetSettings(s.settings)! } : {}),
  segments: s.segments.map(g => ({
    kind: g.kind as SetDraft["segments"][number]["kind"],
    side: g.side as SetDraft["segments"][number]["side"],
    reps: g.reps,
    seconds: g.seconds,
    loadKg: g.loadKg,
    bands: JSON.parse(g.bands) as BandUse[],
    distanceM: g.distanceM,
    avgHr: g.avgHr,
  })),
});
export { toDraft };

// ---------- reads ----------

export const getActiveWorkout = async () =>
  (await db.select().from(workoutsTable).where(eq(workoutsTable.status, "active")).limit(1))[0] ??
  null;

/** Stops the workout's clock; the time until it resumes stays out of its duration. */
export const pauseWorkout = async (id: string) => {
  await db
    .update(workoutsTable)
    .set({ pausedAt: new Date().toISOString() })
    .where(and(eq(workoutsTable.id, id), eq(workoutsTable.status, "active")));
  markDataChanged();
};

/** Starts a paused workout's clock again where it stopped; the pause's length, or null when it wasn't paused. */
export const resumeWorkout = async (workout: SelectWorkout) => {
  const now = Date.now();
  const changes = resumeChanges(workout, now);
  if (!changes) return null;
  // Only while still paused as read: a second resume from the same stale row (a double tap)
  // closes nothing, so the welcome-back sheet and its spot drills come once
  const closed = await db
    .update(workoutsTable)
    .set(changes)
    .where(and(eq(workoutsTable.id, workout.id), eq(workoutsTable.pausedAt, workout.pausedAt!)))
    .returning({ id: workoutsTable.id });
  if (!closed.length) return null;
  markDataChanged();
  return closedPauseMs(workout, now);
};

export const getWorkoutForEvent = async (eventId: number) =>
  (await db.select().from(workoutsTable).where(eq(workoutsTable.eventId, eventId)).limit(1))[0] ??
  null;

/** eventId → status, and eventId → readiness and effort where picked, from one query. */
export const loadWorkoutStatuses = async () => {
  const rows = (
    await db
      .select({
        eventId: workoutsTable.eventId,
        status: workoutsTable.status,
        readiness: workoutsTable.readiness,
        resumeReadiness: workoutsTable.resumeReadiness,
        rpe: workoutsTable.rpe,
        pauses: workoutsTable.pauses,
        pausedMs: workoutsTable.pausedMs,
      })
      .from(workoutsTable)
      .where(isNotNull(workoutsTable.eventId))
  )
    // The calendar battery shows the latest answer: the one picked after a long pause wins
    .map(r => ({
      ...r,
      eventId: r.eventId as number,
      readiness: r.resumeReadiness ?? r.readiness,
    }));
  return {
    status: new Map(rows.map(r => [r.eventId, r.status])),
    readiness: readinessByEvent(rows),
    rpe: rpeByEvent(rows),
    split: new Set(rows.filter(isSplitSession).map(r => r.eventId)),
  };
};

export const hasTemplate = async (presetId: number) =>
  (
    await db
      .select({ id: templateItemsTable.id })
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, presetId))
      .limit(1)
  ).length > 0;

export const loadSets = async (workoutExerciseIds: string[]): Promise<Map<string, LoggedSet[]>> => {
  const result = new Map<string, LoggedSet[]>();
  if (!workoutExerciseIds.length) return result;

  const sets = await db
    .select()
    .from(workoutSetsTable)
    .where(inArray(workoutSetsTable.workoutExerciseId, workoutExerciseIds))
    .orderBy(asc(workoutSetsTable.position));
  const segments = sets.length
    ? await db
        .select()
        .from(workoutSetSegmentsTable)
        .where(
          inArray(
            workoutSetSegmentsTable.workoutSetId,
            sets.map(s => s.id)
          )
        )
        .orderBy(asc(workoutSetSegmentsTable.position))
    : [];
  const pain = await loadPainForSets(sets.map(s => s.id));
  const skips = await loadSetSkips(sets.filter(s => s.skipped).map(s => s.id));

  for (const s of sets) {
    const list = result.get(s.workoutExerciseId) ?? [];
    list.push({
      ...s,
      segments: segments.filter(g => g.workoutSetId === s.id),
      pain: pain.get(s.id) ?? [],
      skipPain: skips.get(s.id) ?? null,
    });
    result.set(s.workoutExerciseId, list);
  }
  return result;
};

export const loadSession = async (workoutId: string): Promise<SessionDetail | null> => {
  const [workout] = await db.select().from(workoutsTable).where(eq(workoutsTable.id, workoutId));
  if (!workout) return null;

  const rows = await db
    .select({ we: workoutExercisesTable, exercise: exercisesTable })
    .from(workoutExercisesTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, workoutExercisesTable.exerciseId))
    .where(eq(workoutExercisesTable.workoutId, workoutId));
  const ids = rows.map(r => r.we.id);
  const [sets, skips] = await Promise.all([loadSets(ids), loadSkipPain(ids)]);

  return {
    workout,
    exercises: rows.map(r => ({
      ...r.we,
      // A timed row (warm-up timer) is time only, whatever its exercise's kind
      exercise: r.we.timed ? { ...r.exercise, kind: "time" } : r.exercise,
      sets: sets.get(r.we.id) ?? [],
      skipPain: skips.get(r.we.id) ?? null,
    })),
  };
};

/** Finished history per exercise, for ghost values (excluding the current session). */
export const loadHistory = async (exerciseIds: string[], excludeWorkoutId: string) => {
  const result = new Map<string, HistoryEntry[]>();
  if (!exerciseIds.length) return result;

  const rows = await db
    .select({
      id: workoutExercisesTable.id,
      exerciseId: workoutExercisesTable.exerciseId,
      presetId: workoutsTable.presetId,
      startedAt: workoutsTable.startedAt,
      workoutId: workoutsTable.id,
      targetMax: workoutExercisesTable.targetMax,
      plannedSets: workoutExercisesTable.plannedSets,
      source: workoutsTable.source,
    })
    .from(workoutExercisesTable)
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(
      and(
        inArray(workoutExercisesTable.exerciseId, exerciseIds),
        eq(workoutsTable.status, "finished"),
        // A result logged on the Progress tab is never "last time"
        ne(workoutsTable.source, "log")
      )
    )
    .orderBy(desc(workoutsTable.startedAt));

  // Only the latest few per exercise matter; cap to keep the set query small
  const recent = rows.filter(r => r.workoutId !== excludeWorkoutId);
  const perExercise = new Map<string, typeof recent>();
  for (const r of recent) {
    const list = perExercise.get(r.exerciseId) ?? [];
    if (list.length < 10) list.push(r);
    perExercise.set(r.exerciseId, list);
  }
  const kept = [...perExercise.values()].flat();
  const sets = await loadSets(kept.map(r => r.id));

  for (const r of kept) {
    const list = result.get(r.exerciseId) ?? [];
    // Skipped sets were never done: ghosts and comparisons use only the real ones
    const done = (sets.get(r.id) ?? []).filter(s => !s.skipped);
    list.push({
      workoutExerciseId: r.id,
      presetId: r.presetId,
      startedAt: r.startedAt,
      sets: done.map(toDraft),
      rests: restsBefore(done),
      styles: workStyles(done),
      reserves: done.filter(s => !s.warmup).map(s => s.reserve ?? null),
      targetMax: r.targetMax,
      plannedSets: r.plannedSets,
      source: r.source,
    });
    result.set(r.exerciseId, list);
  }
  return result;
};

/** Undo on the progression bump: this workout's rows start from the unbumped value. */
export const setBumpUndone = (workoutExerciseId: string) => {
  db.update(workoutExercisesTable)
    .set({ bumpUndone: true })
    .where(eq(workoutExercisesTable.id, workoutExerciseId))
    .run();
  markDataChanged();
};

/** The warm-up box's plan (see workout/warmup): the sets ＋ planned, [] once dismissed. */
export const setWarmupPlan = (workoutExerciseId: string, plan: SetDraft[]) => {
  db.update(workoutExercisesTable)
    .set({ warmupPlan: JSON.stringify(plan) })
    .where(eq(workoutExercisesTable.id, workoutExerciseId))
    .run();
  markDataChanged();
};

/** The kg the exercise started at last time (same preset first), for a new template item. */
/** The exercise's last finished entry with sets, from this routine if it has one. */
export const lastEntry = async (exerciseId: string, presetId: number) =>
  pickLastEntry((await loadHistory([exerciseId], "")).get(exerciseId) ?? [], presetId);

// ---------- start ----------

/**
 * Creates the workout and copies the template into workout_exercise rows. Returns the workout id.
 * Bodyweight starts as the latest weigh-in, else the last finished session's (any preset); it can be
 * changed in the workout.
 */
export const startWorkout = (input: { eventId: number | null; presetId: number }) =>
  createWorkout(input, { status: "active", startedAt: new Date().toISOString() });

/**
 * "Log workout" on a past event: a finished workout at the times picked, with the routine's rows
 * as planned sets to fill in. Guardrail fixes stay queued for the next workout started live.
 * The first main activity (Snowboarding, Running) logs the picked length as its time: its live
 * clock can't go back to a past day, and the day counts as done straight away.
 */
export const logPastWorkout = (input: {
  eventId: number;
  presetId: number;
  startedAt: Date;
  finishedAt: Date;
}) => {
  const id = createWorkout(
    { eventId: input.eventId, presetId: input.presetId },
    {
      status: "finished",
      startedAt: input.startedAt.toISOString(),
      finishedAt: input.finishedAt.toISOString(),
    }
  );
  const activity = db
    .select({
      id: workoutExercisesTable.id,
      kind: exercisesTable.kind,
      timed: workoutExercisesTable.timed,
      loadStyle: exercisesTable.loadStyle,
      bodyweightKg: workoutsTable.bodyweightKg,
    })
    .from(workoutExercisesTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, workoutExercisesTable.exerciseId))
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(and(eq(workoutExercisesTable.workoutId, id), eq(workoutExercisesTable.section, "main")))
    .orderBy(asc(workoutExercisesTable.position))
    .all()
    .find(r => isActivity(r.kind, r.timed));
  if (activity) {
    const ms = input.finishedAt.getTime() - input.startedAt.getTime();
    const seconds = loggedSeconds(activity.kind, Math.round(ms / 1000));
    confirmSet(
      activity.id,
      runDraft(null, seconds, null),
      activity.loadStyle as LoadStyle,
      activity.bodyweightKg
    );
  }
  return id;
};

const createWorkout = (
  input: { eventId: number | null; presetId: number },
  when: { status: "active" | "finished"; startedAt: string; finishedAt?: string }
) => {
  const id = newId();

  db.transaction(tx => {
    const [last] = tx
      .select({ bodyweightKg: workoutsTable.bodyweightKg })
      .from(workoutsTable)
      .where(and(eq(workoutsTable.status, "finished"), isNotNull(workoutsTable.bodyweightKg)))
      .orderBy(desc(workoutsTable.startedAt))
      .limit(1)
      .all();
    const weigh = tx.select().from(weighInTable).orderBy(desc(weighInTable.at)).limit(1).get();

    tx.insert(workoutsTable)
      .values({
        id,
        ...input,
        bodyweightKg: startBodyweight(weigh?.kg ?? null, last?.bodyweightKg ?? null),
        ...when,
      })
      .run();

    const template = tx
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, input.presetId))
      .orderBy(asc(templateItemsTable.position))
      .all();

    // Last note per exercise in this preset (latest session first)
    const noteRows = tx
      .select({ exerciseId: workoutExercisesTable.exerciseId, note: workoutExercisesTable.note })
      .from(workoutExercisesTable)
      .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
      .where(and(eq(workoutsTable.presetId, input.presetId), eq(workoutsTable.status, "finished")))
      .orderBy(desc(workoutsTable.startedAt))
      .all();
    const lastNotes = new Map<string, string | null>();
    for (const r of noteRows) if (!lastNotes.has(r.exerciseId)) lastNotes.set(r.exerciseId, r.note);

    const rows = planFromTemplate(id, template, lastNotes, newId);
    if (rows.length) tx.insert(workoutExercisesTable).values(rows).run();
    // Outside the if, so a routine of only warm-ups still gets its fixes read (they stay queued)
    if (when.status === "active") applyGuardrailFixes(tx, id);
  });

  markDataChanged();
  return id;
};

/** "Start now": on today's planned event for the routine when it has no workout yet, else on a new one. */
export const startWorkoutNow = async (preset: SelectPreset, presets: SelectPreset[]) => {
  const now = new Date();
  // Today's planned event for the routine takes the workout, so it doesn't show twice
  const [events, used] = await Promise.all([
    db.select().from(eventsTable),
    db
      .select({ eventId: workoutsTable.eventId })
      .from(workoutsTable)
      .where(isNotNull(workoutsTable.eventId)),
  ]);
  const planned = todaysOpenEvent(
    events,
    preset,
    presets,
    new Set(used.map(u => u.eventId as number)),
    now
  );
  if (planned) {
    return {
      event: planned,
      workoutId: startWorkout({ eventId: planned.id, presetId: preset.id }),
    };
  }
  const [event] = await db
    .insert(eventsTable)
    .values({
      title: preset.title,
      color: preset.color,
      presetId: preset.id,
      start: now.toISOString(),
      end: add(now, { hours: 2 }).toISOString(),
      locked: false,
    })
    .returning();
  onDataChanged();
  return {
    event,
    workoutId: startWorkout({ eventId: event.id, presetId: preset.id }),
  };
};

/**
 * Saves what happened instead of a workout: didn't train, sick, injured, rested or didn't rest.
 * Returns the new workout's id (an injured day's pain spots hang off it).
 */
export const saveOutcome = async (
  event: SelectEvent,
  presetId: number | null,
  status: Outcome,
  note = ""
) => {
  const id = newId();
  await db.insert(workoutsTable).values({
    id,
    eventId: event.id,
    presetId,
    status,
    startedAt: event.start,
    note: note.trim() || null,
  });
  markDataChanged();
  return id;
};

// ---------- sets ----------

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * When a new set happened: now, or the workout's end when it ended before now (a workout logged
 * after the fact, or a set added to an old one later), so the set counts on the workout's day.
 */
const setTime = (tx: Tx, workoutExerciseId: string) => {
  const now = new Date().toISOString();
  const row = tx
    .select({ status: workoutsTable.status, finishedAt: workoutsTable.finishedAt })
    .from(workoutExercisesTable)
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(eq(workoutExercisesTable.id, workoutExerciseId))
    .all()[0];
  const ended = row?.status === "finished" && row.finishedAt && row.finishedAt < now;
  return ended ? row.finishedAt! : now;
};

/** The workout a set's exercise belongs to and its local day, which date the set's pain rows. */
const workoutDay = (tx: Tx, workoutExerciseId: string) => {
  const row = tx
    .select({ workoutId: workoutsTable.id, startedAt: workoutsTable.startedAt })
    .from(workoutExercisesTable)
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(eq(workoutExercisesTable.id, workoutExerciseId))
    .all()[0];
  if (!row) throw new Error(`No workout for exercise ${workoutExerciseId}`);
  return { workoutId: row.workoutId, date: format(new Date(row.startedAt), "yyyy-MM-dd") };
};

const insertSegments = (
  tx: Tx,
  setId: string,
  draft: SetDraft,
  loadStyle: LoadStyle,
  bodyweightKg: number | null
) => {
  tx.insert(workoutSetSegmentsTable)
    .values(
      draft.segments.map((s, i) => ({
        id: newId(),
        workoutSetId: setId,
        position: i,
        kind: s.kind,
        side: s.side,
        reps: s.reps,
        seconds: s.seconds,
        loadKg: s.loadKg,
        bands: JSON.stringify(s.bands),
        totalKg: totalKg(loadStyle, bodyweightKg, s.loadKg),
        distanceM: s.distanceM ?? null,
        avgHr: s.avgHr ?? null,
      }))
    )
    .run();
};

/**
 * Confirms a set (✓ or editor save). totalKg uses today's bodyweight. `restSec` is the rest timer
 * that ran before it (see restTimer.restForSet). Returns the new set's id.
 */
export const confirmSet = (
  workoutExerciseId: string,
  draft: SetDraft,
  loadStyle: LoadStyle,
  bodyweightKg: number | null,
  restSec: number | null = null
) => {
  const setId = newId();
  db.transaction(tx => {
    const last = tx
      .select({ position: workoutSetsTable.position })
      .from(workoutSetsTable)
      .where(eq(workoutSetsTable.workoutExerciseId, workoutExerciseId))
      .orderBy(desc(workoutSetsTable.position))
      .limit(1)
      .all()[0];
    // A new set keeps only the settings its exercise has now, not a removed one's value
    const exercise = tx
      .select({ id: exercisesTable.id, settings: exercisesTable.settings })
      .from(exercisesTable)
      .where(
        draft.asExerciseId
          ? eq(exercisesTable.id, draft.asExerciseId)
          : eq(
              exercisesTable.id,
              tx
                .select({ id: workoutExercisesTable.exerciseId })
                .from(workoutExercisesTable)
                .where(eq(workoutExercisesTable.id, workoutExerciseId))
            )
      )
      .get();
    const settings = exercise
      ? currentValues(exerciseSettings(exercise), draft.settings)
      : draft.settings;
    tx.insert(workoutSetsTable)
      .values({
        id: setId,
        workoutExerciseId,
        position: (last?.position ?? -1) + 1,
        warmup: draft.warmup,
        completedAt: setTime(tx, workoutExerciseId),
        tags: tagsOnConfirm(draft.pending?.tags, draft.style),
        note: draft.pending?.note.trim() || null,
        restSec,
        exerciseId: draft.asExerciseId ?? null,
        settings: serializeSetSettings(settings),
      })
      .run();
    insertSegments(tx, setId, draft, loadStyle, bodyweightKg);
    const pain = draft.pending?.pain ?? [];
    if (
      pain.length &&
      parseSetTags(tagsOnConfirm(draft.pending?.tags, draft.style)).tags.includes("pain")
    )
      replaceSetPain(tx, { id: setId, ...workoutDay(tx, workoutExerciseId) }, pain);
  });
  markDataChanged();
  return setId;
};

/** Skips the exercise's next set this once: a set with no segments holds its row. Returns its id. */
export const skipSet = (workoutExerciseId: string) => {
  const id = newId();
  db.transaction(tx => {
    const last = tx
      .select({ position: workoutSetsTable.position })
      .from(workoutSetsTable)
      .where(eq(workoutSetsTable.workoutExerciseId, workoutExerciseId))
      .orderBy(desc(workoutSetsTable.position))
      .limit(1)
      .all()[0];
    tx.insert(workoutSetsTable)
      .values({
        id,
        workoutExerciseId,
        position: (last?.position ?? -1) + 1,
        skipped: true,
        completedAt: setTime(tx, workoutExerciseId),
      })
      .run();
  });
  markDataChanged();
  return id;
};

/** Why a skipped set was skipped: its spots with their reason replace any before (null clears). */
export const setSkippedSetReason = (setId: string, skip: SkipPain | null) => {
  db.transaction(tx => {
    const set = tx
      .select({ workoutExerciseId: workoutSetsTable.workoutExerciseId })
      .from(workoutSetsTable)
      .where(eq(workoutSetsTable.id, setId))
      .all()[0];
    if (!set) return;
    replaceSkippedSetPain(tx, { id: setId, ...workoutDay(tx, set.workoutExerciseId) }, skip);
  });
  markDataChanged();
};

export const updateSet = (
  setId: string,
  draft: SetDraft,
  loadStyle: LoadStyle,
  bodyweightKg: number | null
) => {
  db.transaction(tx => {
    // The editor's style chips replace the set's style tags; how it felt stays
    const style = draft.style;
    const tags =
      style &&
      serializeSetTags(
        withStyle(
          parseSetTags(
            tx
              .select({ tags: workoutSetsTable.tags })
              .from(workoutSetsTable)
              .where(eq(workoutSetsTable.id, setId))
              .all()[0]?.tags
          ),
          style
        )
      );
    tx.update(workoutSetsTable)
      .set({
        warmup: draft.warmup,
        ...(tags ? { tags } : {}),
        // No settings on the draft (the section Play timer's) leaves the stored values alone
        ...(draft.settings !== undefined ? { settings: serializeSetSettings(draft.settings) } : {}),
      })
      .where(eq(workoutSetsTable.id, setId))
      .run();
    tx.delete(workoutSetSegmentsTable).where(eq(workoutSetSegmentsTable.workoutSetId, setId)).run();
    insertSegments(tx, setId, draft, loadStyle, bodyweightKg);
  });
  markDataChanged();
};

/** Saves a set's quick tags and note; an empty note is stored as none. */
export const updateSetNote = (
  set: { id: string; workoutExerciseId: string },
  tags: SetTags,
  note: string
) => {
  db.transaction(tx => {
    tx.update(workoutSetsTable)
      .set({ tags: serializeSetTags(tags), note: note.trim() || null })
      .where(eq(workoutSetsTable.id, set.id))
      .run();
    replaceSetPain(
      tx,
      { id: set.id, ...workoutDay(tx, set.workoutExerciseId) },
      tags.tags.includes("pain") ? tags.pain : []
    );
  });
  markDataChanged();
};

/** A logged set's rest before it, changed by hand (the timer missed a longer rest); null removes it */
export const setSetRest = (setId: string, restSec: number | null) => {
  db.update(workoutSetsTable).set({ restSec }).where(eq(workoutSetsTable.id, setId)).run();
  markDataChanged();
};

/** A logged set's reps in reserve (spec 33), 0–3; null clears it */
export const setSetReserve = (setId: string, reserve: number | null) => {
  db.update(workoutSetsTable).set({ reserve }).where(eq(workoutSetsTable.id, setId)).run();
  markDataChanged();
};

export const deleteSet = (setId: string) => {
  db.transaction(tx => {
    deletePainForSets(tx, [setId]);
    tx.delete(workoutSetSegmentsTable).where(eq(workoutSetSegmentsTable.workoutSetId, setId)).run();
    tx.delete(workoutSetsTable).where(eq(workoutSetsTable.id, setId)).run();
  });
  markDataChanged();
};

// ---------- exercises ----------

/**
 * `plannedSets` 0 plans as many sets as last time. A rep exercise starts at 8–12 reps.
 * `preset`, from a search like "banded pull up": `bands` (equipment ids) on every set, and
 * `styles` on every planned row, so ✓ saves the sets with those style tags. `section` is Main
 * unless the Warm-up's own + Exercise added it.
 */
export const addSessionExercise = async (
  workoutId: string,
  exercise: { id: string; kind: ExerciseKind },
  position: number,
  plannedSets = 0,
  preset: { bands?: string[]; styles?: StyleTag[] } = {},
  section: Section = "main"
) => {
  await db.insert(workoutExercisesTable).values({
    id: newId(),
    workoutId,
    exerciseId: exercise.id,
    position,
    section,
    supersetGroup: null,
    plannedSets,
    ...startTarget(exercise.kind),
    restSec: DEFAULT_REST_SEC,
    status: "added",
    targetBands: preset.bands?.length ? setBandsText([preset.bands]) : null,
    plannedDrafts: plannedStylesText(plannedSets, preset.styles ?? []),
  });
  markDataChanged();
};

/**
 * A ready warm-up's drills at the start of today's Warm-up section, one set each with no rest,
 * before the routine's own warm-up exercises (the routine stays as it is; the finish page offers
 * to keep them). The rows are timed: each drill's `target` is seconds, both sides together for a
 * per-side drill. Returns the new rows' ids.
 */
export const addSessionWarmup = (
  workoutId: string,
  drills: { exerciseId: string; target: number }[]
) => {
  if (!drills.length) return [];
  const ids = db.transaction(tx => insertWarmupRowsTx(tx, workoutId, drills));
  markDataChanged();
  return ids;
};

/**
 * Drills put first in a routine's Warm-up, one timed set each with no rest (`target` is seconds),
 * before its own warm-up rows. An exercise the routine has already, in any section, or twice in
 * `drills` is left out. Returns the new rows' ids, for Undo.
 */
export const addRoutineWarmup = (
  presetId: number,
  drills: { exerciseId: string; target: number }[]
) => {
  const ids = db.transaction(tx => {
    const template = tx
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, presetId))
      .all();
    const have = new Set(template.map(t => t.exerciseId));
    const fresh = drills.filter(d => !have.has(d.exerciseId) && (have.add(d.exerciseId), true));
    if (!fresh.length) return [];
    for (const t of template.filter(t => t.section === "warmup"))
      tx.update(templateItemsTable)
        .set({ position: t.position + fresh.length })
        .where(eq(templateItemsTable.id, t.id))
        .run();
    return fresh.map((d, i) => {
      const id = newId();
      tx.insert(templateItemsTable)
        .values({
          id,
          presetId,
          exerciseId: d.exerciseId,
          position: i,
          section: "warmup",
          supersetGroup: null,
          sets: 1,
          targetMin: d.target,
          targetMax: d.target,
          timed: true,
          restSec: null,
          note: null,
        })
        .run();
      return id;
    });
  });
  markDataChanged();
  return ids;
};

/** The welcome-back sheet's drills: first in Warm-up, marked so the finish page leaves them out */
export const addRewarmDrills = (
  workoutId: string,
  drills: { exerciseId: string; target: number }[]
) => {
  if (!drills.length) return [];
  const ids = db.transaction(tx => insertWarmupRowsTx(tx, workoutId, drills, null, true));
  markDataChanged();
  return ids;
};

/** "Remove from workout": deletes the exercise and its sets from this session; the template stays. */
/** This workout's exercises, sets and segments as stored, for Undo after a menu change. */
export type SessionSnapshot = {
  workoutId: string;
  exercises: SelectWorkoutExercise[];
  sets: SelectWorkoutSet[];
  segments: SelectWorkoutSetSegment[];
  pain: SelectPain[];
};

const sessionRows = (tx: Pick<typeof db, "select">, workoutId: string) => {
  const exercises = tx
    .select()
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, workoutId))
    .all();
  const sets = exercises.length
    ? tx
        .select()
        .from(workoutSetsTable)
        .where(
          inArray(
            workoutSetsTable.workoutExerciseId,
            exercises.map(e => e.id)
          )
        )
        .all()
    : [];
  const segments = sets.length
    ? tx
        .select()
        .from(workoutSetSegmentsTable)
        .where(
          inArray(
            workoutSetSegmentsTable.workoutSetId,
            sets.map(s => s.id)
          )
        )
        .all()
    : [];
  // Its sets' pain and its skipped exercises' spots
  const pain = exercises.length
    ? tx
        .select()
        .from(painTable)
        .where(
          or(
            inArray(
              painTable.setId,
              sets.map(s => s.id)
            ),
            inArray(
              painTable.workoutExerciseId,
              exercises.map(e => e.id)
            )
          )
        )
        .all()
    : [];
  return { exercises, sets, segments, pain };
};

export const snapshotSession = (workoutId: string): SessionSnapshot => ({
  workoutId,
  ...sessionRows(db, workoutId),
});

/** Puts the workout's exercises, sets and segments back as they were in `snapshot`. */
export const restoreSession = (snapshot: SessionSnapshot) => {
  // Undo in the workout doesn't call markDataChanged
  bumpDataVersion();
  db.transaction(tx => {
    const now = sessionRows(tx, snapshot.workoutId);
    if (now.pain.length)
      tx.delete(painTable)
        .where(
          inArray(
            painTable.id,
            now.pain.map(p => p.id)
          )
        )
        .run();
    if (now.segments.length)
      tx.delete(workoutSetSegmentsTable)
        .where(
          inArray(
            workoutSetSegmentsTable.id,
            now.segments.map(s => s.id)
          )
        )
        .run();
    if (now.sets.length)
      tx.delete(workoutSetsTable)
        .where(
          inArray(
            workoutSetsTable.id,
            now.sets.map(s => s.id)
          )
        )
        .run();
    tx.delete(workoutExercisesTable)
      .where(eq(workoutExercisesTable.workoutId, snapshot.workoutId))
      .run();
    if (snapshot.exercises.length)
      tx.insert(workoutExercisesTable).values(snapshot.exercises).run();
    if (snapshot.sets.length) tx.insert(workoutSetsTable).values(snapshot.sets).run();
    if (snapshot.segments.length)
      tx.insert(workoutSetSegmentsTable).values(snapshot.segments).run();
    if (snapshot.pain.length) tx.insert(painTable).values(snapshot.pain).run();
  });
  markDataChanged();
};

export const removeSessionExercise = (id: string) => {
  db.transaction(tx => {
    const setIds = tx
      .select({ id: workoutSetsTable.id })
      .from(workoutSetsTable)
      .where(eq(workoutSetsTable.workoutExerciseId, id))
      .all()
      .map(s => s.id);
    if (setIds.length) {
      deletePainForSets(tx, setIds);
      tx.delete(workoutSetSegmentsTable)
        .where(inArray(workoutSetSegmentsTable.workoutSetId, setIds))
        .run();
      tx.delete(workoutSetsTable).where(inArray(workoutSetsTable.id, setIds)).run();
    }
    deleteSkipPain(tx, [id]);
    tx.delete(workoutExercisesTable).where(eq(workoutExercisesTable.id, id)).run();
    endLoneSupersets(tx);
  });
  markDataChanged();
};

/**
 * "Skip today", with a note and the spots it was skipped for (hurts, protecting, feels off); a
 * new skip replaces any spots stored before.
 */
export const skipSessionExercise = (id: string, note: string, skip: SkipPain | null = null) => {
  db.transaction(tx => {
    tx.update(workoutExercisesTable)
      .set({ status: "skipped", ...(note.trim() ? { note: note.trim() } : {}) })
      .where(eq(workoutExercisesTable.id, id))
      .run();
    replaceSkipPain(tx, { id, ...workoutDay(tx, id) }, skip);
  });
  markDataChanged();
};

/**
 * Undo of a skip: the exercise is planned again and its skip spots go. Only for exercises that
 * were planned before the skip (planFromTemplate's status), as guardrail skips are.
 */
export const unskipSessionExercise = (id: string, status = "planned") => {
  db.transaction(tx => {
    tx.update(workoutExercisesTable).set({ status }).where(eq(workoutExercisesTable.id, id)).run();
    deleteSkipPain(tx, [id]);
  });
  markDataChanged();
};

/**
 * Switches to another step of the exercise's progression. Before any work set is done the card
 * switches whole; after, the done sets stay and the rest continue on the new step in a new card
 * right after it (see splitForStep).
 */
/** A card with its sets' warm-up flags, and the workout's card places, for a split or swap. */
const cardAndPlaces = (tx: Pick<typeof db, "select">, id: string) => {
  const we = tx
    .select()
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.id, id))
    .all()[0];
  if (!we) return null;
  const sets = tx
    .select({ warmup: workoutSetsTable.warmup })
    .from(workoutSetsTable)
    .where(eq(workoutSetsTable.workoutExerciseId, id))
    .all();
  const all = tx
    .select({
      id: workoutExercisesTable.id,
      position: workoutExercisesTable.position,
      section: workoutExercisesTable.section,
    })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, we.workoutId))
    .all();
  return { we, sets, all };
};

/** changeSessionExercise inside a transaction, for writes that also change the routine. */
export const changeStepTx = (tx: Tx, id: string, exerciseId: string) => {
  const found = cardAndPlaces(tx, id);
  if (!found) return;
  const { we, sets, all } = found;
  const split = splitForStep({ ...we, sets }, all, exerciseId);
  if (!split) {
    tx.update(workoutExercisesTable)
      .set({ exerciseId })
      .where(eq(workoutExercisesTable.id, id))
      .run();
    return;
  }
  for (const { id: shifted, position } of split.shifts)
    tx.update(workoutExercisesTable)
      .set({ position })
      .where(eq(workoutExercisesTable.id, shifted))
      .run();
  tx.update(workoutExercisesTable).set(split.keep).where(eq(workoutExercisesTable.id, id)).run();
  tx.insert(workoutExercisesTable)
    .values({ id: newId(), ...split.added })
    .run();
};

export const changeSessionExercise = (id: string, exerciseId: string) => {
  db.transaction(tx => changeStepTx(tx, id, exerciseId));
  markDataChanged();
};

/**
 * "Swap exercise": some of the sets left go to another exercise in a new card right after this
 * one; done sets stay here and the original's remaining sets follow (see planSwap).
 */
export const swapSessionExercise = (id: string, swap: Swap) => {
  db.transaction(tx => {
    const found = cardAndPlaces(tx, id);
    if (!found) return;
    const plan = planSwap({ ...found.we, sets: found.sets }, found.all, swap);
    for (const { id: shifted, position } of plan.shifts)
      tx.update(workoutExercisesTable)
        .set({ position })
        .where(eq(workoutExercisesTable.id, shifted))
        .run();
    tx.update(workoutExercisesTable).set(plan.update).where(eq(workoutExercisesTable.id, id)).run();
    if (plan.added.length)
      tx.insert(workoutExercisesTable)
        .values(plan.added.map(card => ({ id: newId(), ...card })))
        .run();
  });
  markDataChanged();
};

/**
 * "Another" on a sore spot's drill: the card becomes another drill with its own timed target
 * (seconds); only for a drill with nothing logged yet.
 */
export const replaceSessionDrill = (id: string, exerciseId: string, targetSec: number) => {
  db.update(workoutExercisesTable)
    .set({ exerciseId, targetMin: targetSec, targetMax: targetSec, timed: true })
    .where(eq(workoutExercisesTable.id, id))
    .run();
  markDataChanged();
};

export const updateSessionExerciseNote = async (id: string, note: string) => {
  await db
    .update(workoutExercisesTable)
    .set({ note: note.trim() || null })
    .where(eq(workoutExercisesTable.id, id));
  markDataChanged();
};

/** How many sets this workout plans for the exercise, e.g. one fewer; the routine stays. */
export const setSessionExerciseSets = async (id: string, plannedSets: number) => {
  await db
    .update(workoutExercisesTable)
    .set({ plannedSets: Math.max(1, plannedSets) })
    .where(eq(workoutExercisesTable.id, id));
  markDataChanged();
};

/**
 * One kg for every set of this workout's exercise that isn't logged yet; logged sets keep theirs.
 * The routine stays as it is.
 */
export const setSessionExerciseLoad = async (id: string, kg: number | null) => {
  await db
    .update(workoutExercisesTable)
    .set({ targetLoadKg: kg, targetSetLoadsKg: null })
    .where(eq(workoutExercisesTable.id, id));
  markDataChanged();
};

/** The routine's rows for the exercise and section take `changes`; a group row's go to its group. */
const setRoutineRowsTx = (
  tx: Tx,
  presetId: number,
  we: Pick<SelectWorkoutExercise, "exerciseId" | "section">,
  changes: { restSec?: number | null; targetMin?: number | null; targetMax?: number | null }
) => {
  const rows = tx
    .select({ id: templateItemsTable.id })
    .from(templateItemsTable)
    .where(
      and(
        eq(templateItemsTable.presetId, presetId),
        eq(templateItemsTable.exerciseId, we.exerciseId),
        eq(templateItemsTable.section, we.section)
      )
    )
    .all();
  syncGroupsTx(
    tx,
    rows.map(r => updateRoutineRowTx(tx, r.id, changes))
  );
};

/**
 * "Change rest": the rest after this exercise's sets in this workout; the next ✓ uses it.
 * With `routinePresetId`, the routine's items for the same exercise and section get it too.
 */
export const setSessionExerciseRest = (
  we: Pick<SelectWorkoutExercise, "id" | "exerciseId" | "section">,
  restSec: number | null,
  routinePresetId: number | null
) => {
  db.transaction(tx => {
    tx.update(workoutExercisesTable)
      .set({ restSec })
      .where(eq(workoutExercisesTable.id, we.id))
      .run();
    if (routinePresetId != null) setRoutineRowsTx(tx, routinePresetId, we, { restSec });
  });
  markDataChanged();
};

/**
 * "Change goal": this exercise's target range in this workout, for its goal line and bars. With
 * `routinePresetId`, the routine's items for the same exercise and section get it too.
 */
export const setSessionExerciseTarget = (
  we: Pick<SelectWorkoutExercise, "id" | "exerciseId" | "section">,
  targetMin: number | null,
  targetMax: number | null,
  routinePresetId: number | null
) => {
  db.transaction(tx => {
    tx.update(workoutExercisesTable)
      .set({ targetMin, targetMax })
      .where(eq(workoutExercisesTable.id, we.id))
      .run();
    if (routinePresetId != null)
      setRoutineRowsTx(tx, routinePresetId, we, { targetMin, targetMax });
  });
  markDataChanged();
};

/** Whether the routine has this exercise in this section, so "Change rest" can offer to save it there. */
export const routineHasExercise = async (presetId: number, exerciseId: string, section: string) =>
  (
    await db
      .select({ id: templateItemsTable.id })
      .from(templateItemsTable)
      .where(
        and(
          eq(templateItemsTable.presetId, presetId),
          eq(templateItemsTable.exerciseId, exerciseId),
          eq(templateItemsTable.section, section)
        )
      )
      .limit(1)
  ).length > 0;

/** "Move" during a workout: new positions for this workout's exercises; the routine stays. */
export const saveSessionLayout = (
  changes: {
    id: string;
    position: number;
    supersetGroup?: string | null;
    /** A move to another section (Move's section buttons) */
    section?: string;
    /** null when a move into Warm-up drops the rest */
    restSec?: null;
  }[]
) => {
  db.transaction(tx => {
    for (const { id, position, supersetGroup, section, restSec } of changes)
      tx.update(workoutExercisesTable)
        .set({
          position,
          ...(supersetGroup !== undefined && { supersetGroup }),
          ...(section !== undefined && { section }),
          ...(restSec !== undefined && { restSec }),
        })
        .where(eq(workoutExercisesTable.id, id))
        .run();
  });
  markDataChanged();
};

/**
 * Keeps a changed planned row (`index` 0 is the first work set) without logging it. A draft from
 * the set editor keeps the tags and note picked for the row before.
 */
export const setSessionPlannedDraft = async (
  we: SelectWorkoutExercise,
  index: number,
  draft: SetDraft
) => {
  const pending = draft.pending ?? parsePlannedDrafts(we.plannedDrafts)[index]?.pending;
  const kept = pending ? { ...draft, pending } : draft;
  await db
    .update(workoutExercisesTable)
    .set({ plannedDrafts: withPlannedDraft(we.plannedDrafts, index, kept) })
    .where(eq(workoutExercisesTable.id, we.id));
  markDataChanged();
};

/**
 * "Same for sets 2–4?" (workout/fillSets): several planned rows in one write, onto what is stored
 * now. Returns the text as it was, for Undo.
 */
export const setSessionPlannedRows = (
  weId: string,
  rows: { index: number; draft: SetDraft }[]
): string | null =>
  db.transaction(tx => {
    const was =
      tx
        .select({ plannedDrafts: workoutExercisesTable.plannedDrafts })
        .from(workoutExercisesTable)
        .where(eq(workoutExercisesTable.id, weId))
        .get()?.plannedDrafts ?? null;
    const text = rows.reduce<string | null>(
      (t, { index, draft }) => withPlannedDraft(t, index, draft),
      was
    );
    tx.update(workoutExercisesTable)
      .set({ plannedDrafts: text })
      .where(eq(workoutExercisesTable.id, weId))
      .run();
    markDataChanged();
    return was;
  });

/** Undo for setSessionPlannedRows: the planned rows as they were. */
export const restoreSessionPlannedRows = (weId: string, plannedDrafts: string | null) => {
  db.update(workoutExercisesTable)
    .set({ plannedDrafts })
    .where(eq(workoutExercisesTable.id, weId))
    .run();
  markDataChanged();
};

/**
 * The settings strip (spec 26): rows `from` (the first not ticked) to `count - 1` take `settings`,
 * and rows added later carry them on.
 */
export const setSessionPlannedSettings = (
  weId: string,
  from: number,
  count: number,
  settings: SetSettings
) => {
  db.transaction(tx => {
    const was =
      tx
        .select({ plannedDrafts: workoutExercisesTable.plannedDrafts })
        .from(workoutExercisesTable)
        .where(eq(workoutExercisesTable.id, weId))
        .get()?.plannedDrafts ?? null;
    tx.update(workoutExercisesTable)
      .set({ plannedDrafts: withPlannedSettings(was, from, count, settings) })
      .where(eq(workoutExercisesTable.id, weId))
      .run();
  });
  markDataChanged();
};

// ---------- workout ----------

export const updateWorkout = async (
  id: string,
  changes: Partial<
    Pick<SelectWorkout, "note" | "programLabel" | "rpe" | "readiness" | "resumeReadiness">
  >
) => {
  await db.update(workoutsTable).set(changes).where(eq(workoutsTable.id, id));
  markDataChanged();
};

/** Changes bodyweight and recomputes totalKg of this session's bodyweight-style segments. */
export const updateWorkoutBodyweight = async (
  detail: SessionDetail,
  bodyweightKg: number | null
) => {
  db.transaction(tx => {
    tx.update(workoutsTable)
      .set({ bodyweightKg })
      .where(eq(workoutsTable.id, detail.workout.id))
      .run();
    for (const we of detail.exercises) {
      if (we.exercise.loadStyle !== "bodyweight") continue;
      for (const s of we.sets) {
        for (const g of s.segments) {
          tx.update(workoutSetSegmentsTable)
            .set({ totalKg: totalKg("bodyweight", bodyweightKg, g.loadKg) })
            .where(eq(workoutSetSegmentsTable.id, g.id))
            .run();
        }
      }
    }
  });
  markDataChanged();
};

/** Counts used by the finish flow. */
export const finishCounts = (detail: SessionDetail) =>
  detail.exercises.map(we => ({
    id: we.id,
    exerciseId: we.exerciseId,
    status: we.status,
    ...routineCounts(we),
    // A skipped set holds a planned set's place, so it counts here but not as confirmed
    workSets: we.sets.filter(s => !s.warmup).length,
    skippedSets: we.sets.filter(s => s.skipped).length,
    confirmedSets: we.sets.filter(s => !s.skipped).length,
  }));

/** Counts as they will be after finishing: unconfirmed planned exercises become skipped (in memory only). */
export const finalCounts = (detail: SessionDetail) => {
  const counts = finishCounts(detail);
  const skip = new Set(toSkip(counts));
  return counts.map(c => (skip.has(c.id) ? { ...c, status: "skipped" } : c));
};

/**
 * Ends the workout: unconfirmed planned exercises become skipped and the session closes, in one
 * transaction. Template changes come later, from the finish page (applyTemplateChanges).
 */
export const endWorkout = (detail: SessionDetail) => {
  const skipIds = toSkip(finishCounts(detail));

  db.transaction(tx => {
    // Only here, at the end: before it every exercise stays as it was
    if (skipIds.length) {
      tx.update(workoutExercisesTable)
        .set({ status: "skipped" })
        .where(inArray(workoutExercisesTable.id, skipIds))
        .run();
    }
    const now = Date.now();
    tx.update(workoutsTable)
      // Finishing a paused workout ends its pause: the time paused stays out of the duration
      .set({
        status: "finished",
        finishedAt: new Date(now).toISOString(),
        ...resumeChanges(detail.workout, now),
      })
      .where(eq(workoutsTable.id, detail.workout.id))
      .run();
  });
  markDataChanged();
};

/** Applies the finish page's checked template changes to the workout's preset, all at once. */
export const applyTemplateChanges = (detail: SessionDetail, lines: DiffLine[]) => {
  const presetId = detail.workout.presetId;
  if (presetId == null || !lines.some(l => l.checked)) return;

  db.transaction(tx => {
    const template = tx
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, presetId))
      .all();
    // An added row joins the end of its own section: a Warm-up drill stays in Warm-up
    const nextIn = new Map<string, number>();
    const nextPosition = (section: string) => {
      const next =
        nextIn.get(section) ??
        Math.max(-1, ...template.filter(t => t.section === section).map(t => t.position)) + 1;
      nextIn.set(section, next + 1);
      return next;
    };

    // The ready warm-up last: it shifts Warm-up as it is after any order change
    const checked = lines.filter(l => l.checked);
    const ordered = [
      ...checked.filter(l => l.type !== "warmup"),
      ...checked.filter(l => l.type === "warmup"),
    ];
    for (const line of ordered) {
      if (line.type === "add") {
        const we = detail.exercises.find(e => e.id === line.workoutExerciseId)!;
        tx.insert(templateItemsTable)
          .values({
            id: newId(),
            presetId,
            exerciseId: line.exerciseId,
            position: nextPosition(we.section),
            section: we.section,
            supersetGroup: null,
            sets: line.sets,
            // Copied as it is: a timed row keeps its seconds and stays timed
            targetMin: we.targetMin,
            targetMax: we.targetMax,
            timed: we.timed,
            restSec: we.restSec,
            note: we.note,
          })
          .run();
      } else if (line.type === "warmup") {
        // At the start of Warm-up, before the routine's own warm-up exercises: one set each with
        // today's targets and no rest
        const drills = line.workoutExerciseIds.flatMap(weId => {
          const we = detail.exercises.find(e => e.id === weId);
          return we ? [we] : [];
        });
        const warmup = tx
          .select({ id: templateItemsTable.id, position: templateItemsTable.position })
          .from(templateItemsTable)
          .where(
            and(eq(templateItemsTable.presetId, presetId), eq(templateItemsTable.section, "warmup"))
          )
          .all();
        for (const t of warmup)
          tx.update(templateItemsTable)
            .set({ position: t.position + drills.length })
            .where(eq(templateItemsTable.id, t.id))
            .run();
        drills.forEach((we, i) =>
          tx
            .insert(templateItemsTable)
            .values({
              id: newId(),
              presetId,
              exerciseId: we.exerciseId,
              position: i,
              section: "warmup",
              supersetGroup: null,
              sets: 1,
              targetMin: we.targetMin,
              targetMax: we.targetMax,
              timed: we.timed,
              restSec: null,
              note: null,
            })
            .run()
        );
      } else if (line.type === "supersets") {
        for (const { id, position, supersetGroup } of line.changes)
          tx.update(templateItemsTable)
            .set({ position, supersetGroup })
            .where(eq(templateItemsTable.id, id))
            .run();
      } else if (line.type === "order") {
        for (const { id, position } of line.changes)
          tx.update(templateItemsTable)
            .set({ position })
            .where(eq(templateItemsTable.id, id))
            .run();
      } else if (line.type === "remove") {
        // A group row is the group's: its exercise leaves the group in every routine
        const groupItemId = template.find(t => t.id === line.templateItemId)?.groupItemId;
        if (groupItemId)
          tx.delete(exerciseGroupItemTable).where(eq(exerciseGroupItemTable.id, groupItemId)).run();
        tx.delete(templateItemsTable).where(eq(templateItemsTable.id, line.templateItemId)).run();
      } else {
        // A group row's sets are the group's, in every routine
        updateRoutineRowTx(tx, line.templateItemId, { sets: line.to });
      }
    }
    // Every group here is synced: a group change reaches its other routines, and an order or
    // superset line can't split a group's rows or change their order or letters
    syncGroupsTx(tx, [...template.map(t => t.groupId), ...groupsInRoutineTx(tx, presetId)]);
    endLoneSupersets(tx);
  });
  markDataChanged();
};

/** Template items for the finish checklist, with exercise names (a removed exercise has no session row). */
/**
 * How many earlier finished workouts of this preset had each exercise added on top of the
 * template with at least one work set. Feeds the "added N times" hint in the finish checklist.
 */
export const countPastAdds = async (
  presetId: number,
  exerciseIds: string[],
  excludeWorkoutId: string
) => {
  const counts = new Map<string, number>();
  if (exerciseIds.length === 0) return counts;
  const rows = await db
    .selectDistinct({
      exerciseId: workoutExercisesTable.exerciseId,
      workoutId: workoutsTable.id,
    })
    .from(workoutExercisesTable)
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .innerJoin(workoutSetsTable, eq(workoutSetsTable.workoutExerciseId, workoutExercisesTable.id))
    .where(
      and(
        eq(workoutsTable.presetId, presetId),
        eq(workoutsTable.status, "finished"),
        eq(workoutExercisesTable.status, "added"),
        eq(workoutSetsTable.warmup, false),
        inArray(workoutExercisesTable.exerciseId, exerciseIds)
      )
    );
  for (const r of rows) {
    if (r.workoutId === excludeWorkoutId) continue;
    counts.set(r.exerciseId, (counts.get(r.exerciseId) ?? 0) + 1);
  }
  return counts;
};

export const loadTemplateRefs = (presetId: number) =>
  db
    .select({
      id: templateItemsTable.id,
      exerciseId: templateItemsTable.exerciseId,
      sets: templateItemsTable.sets,
      position: templateItemsTable.position,
      section: templateItemsTable.section,
      supersetGroup: templateItemsTable.supersetGroup,
      // An exercise group's row: a change to it changes the group in every routine
      groupId: templateItemsTable.groupId,
      name: exercisesTable.name,
    })
    .from(templateItemsTable)
    .leftJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
    .where(eq(templateItemsTable.presetId, presetId));

/** workoutId → its calendar event's title, for cards that name past workouts */
export const loadWorkoutTitles = async (workoutIds: string[]) => {
  if (!workoutIds.length) return new Map<string, string>();
  const rows = await db
    .select({ id: workoutsTable.id, title: eventsTable.title })
    .from(workoutsTable)
    .innerJoin(eventsTable, eq(eventsTable.id, workoutsTable.eventId))
    .where(inArray(workoutsTable.id, workoutIds));
  return new Map(rows.map(r => [r.id, r.title]));
};
