import { and, asc, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { ymd } from "../workout/guardrails/history";
import { parseAreas } from "../workout/guardrails/regions";
import { planRegions, stepUp, type LoadPlan, type PlanSession } from "../workout/loadPlan";
import { reached } from "../workout/progression";
import { exerciseInfo } from "./exerciseInfo";
import { newId } from "./ids";
import {
  exercisesTable,
  loadPlanEventTable,
  loadPlanTable,
  workoutExercisesTable,
  workoutsTable,
} from "./schema";
import type { ExerciseKind, SelectExercise, SelectLoadPlan, SelectLoadPlanEvent } from "./types";
import { loadSets, toDraft } from "./workoutSession";

type Offer = "flag" | "pain";

const toPlan = (r: SelectLoadPlan): LoadPlan => ({
  id: r.id,
  exerciseId: r.exerciseId,
  loadKg: r.loadKg,
  targetKg: r.targetKg,
  stepKg: r.stepKg,
  weeksPerStep: r.weeksPerStep,
  loadSince: r.loadSince,
});

const getPlan = async (id: string) => {
  const [row] = await db.select().from(loadPlanTable).where(eq(loadPlanTable.id, id));
  if (!row) throw new Error(`No load plan ${id}`);
  return toPlan(row);
};

/** The regions a plan on this exercise watches: its joints and primary muscles (library fallback) */
export const exercisePlanRegions = (
  exercise: Pick<
    SelectExercise,
    "id" | "areas" | "muscles" | "gluteParts" | "equipment" | "level" | "instructions"
  >
) => planRegions({ areas: parseAreas(exercise.areas), muscles: exerciseInfo(exercise).muscles });

/** The plans not stopped or reached, oldest first */
export const loadActivePlans = async (): Promise<LoadPlan[]> =>
  (
    await db
      .select()
      .from(loadPlanTable)
      .where(isNull(loadPlanTable.archivedAt))
      .orderBy(loadPlanTable.createdAt)
  ).map(toPlan);

/**
 * The plans that reached their target at or after an ISO time, oldest first: a workout's
 * "Target reached" from its start on, which survives the screen remounting
 */
export const loadReachedPlans = async (since: string): Promise<LoadPlan[]> =>
  (
    await db
      .select()
      .from(loadPlanTable)
      .where(
        and(
          gte(loadPlanTable.archivedAt, since),
          sql`${loadPlanTable.loadKg} >= ${loadPlanTable.targetKg}`
        )
      )
      .orderBy(loadPlanTable.createdAt)
  ).map(toPlan);

/** Every plan, stopped and reached ones too, oldest first: goal progress keeps their history */
export const loadAllPlans = (): Promise<SelectLoadPlan[]> =>
  db.select().from(loadPlanTable).orderBy(asc(loadPlanTable.createdAt));

/** Every plan event, oldest first, for the calendar's step pills (loadPlanEvents reads one exercise) */
export const loadAllPlanEvents = (): Promise<SelectLoadPlanEvent[]> =>
  db.select().from(loadPlanEventTable).orderBy(asc(loadPlanEventTable.date), sql`rowid asc`);

/** An exercise's plan history and dismissed offers, newest first */
export const loadPlanEvents = (exerciseId: string): Promise<SelectLoadPlanEvent[]> =>
  db
    .select()
    .from(loadPlanEventTable)
    .where(eq(loadPlanEventTable.exerciseId, exerciseId))
    .orderBy(desc(loadPlanEventTable.date), sql`rowid desc`);

/** The dismissed plan offers, by exercise id */
export const loadDismissals = async () => {
  const rows = await db
    .select()
    .from(loadPlanEventTable)
    .where(eq(loadPlanEventTable.kind, "offer_dismissed"));
  const result = new Map<string, { offer: Offer; date: string }[]>();
  for (const r of rows) {
    if (r.offer !== "flag" && r.offer !== "pain") continue;
    result.set(r.exerciseId, [
      ...(result.get(r.exerciseId) ?? []),
      { offer: r.offer, date: r.date },
    ]);
  }
  return result;
};

/** Starts a plan at its load from today */
export const startPlan = async (
  p: Omit<LoadPlan, "id" | "loadSince">,
  now = new Date()
): Promise<LoadPlan> => {
  const plan: LoadPlan = {
    id: newId(),
    exerciseId: p.exerciseId,
    loadKg: p.loadKg,
    targetKg: p.targetKg,
    stepKg: p.stepKg,
    weeksPerStep: p.weeksPerStep,
    loadSince: ymd(now),
  };
  db.transaction(tx => {
    tx.insert(loadPlanTable)
      .values({ ...plan, createdAt: now.toISOString(), archivedAt: null })
      .run();
    tx.insert(loadPlanEventTable)
      .values({
        id: newId(),
        exerciseId: plan.exerciseId,
        planId: plan.id,
        date: plan.loadSince,
        kind: "started",
        loadKg: plan.loadKg,
        offer: null,
      })
      .run();
  });
  markDataChanged();
  return plan;
};

/** Saves the setup sheet's changes; a new load restarts its clock from today */
export const editPlan = async (
  id: string,
  p: Pick<LoadPlan, "loadKg" | "targetKg" | "stepKg" | "weeksPerStep">,
  now = new Date()
): Promise<LoadPlan> => {
  const old = await getPlan(id);
  const restarted = p.loadKg !== old.loadKg;
  const plan: LoadPlan = {
    ...old,
    loadKg: p.loadKg,
    targetKg: p.targetKg,
    stepKg: p.stepKg,
    weeksPerStep: p.weeksPerStep,
    loadSince: restarted ? ymd(now) : old.loadSince,
  };
  db.transaction(tx => {
    tx.update(loadPlanTable)
      .set({
        loadKg: plan.loadKg,
        targetKg: plan.targetKg,
        stepKg: plan.stepKg,
        weeksPerStep: plan.weeksPerStep,
        loadSince: plan.loadSince,
      })
      .where(eq(loadPlanTable.id, id))
      .run();
    if (restarted)
      tx.insert(loadPlanEventTable)
        .values({
          id: newId(),
          exerciseId: plan.exerciseId,
          planId: id,
          date: plan.loadSince,
          kind: "restarted",
          loadKg: plan.loadKg,
          offer: null,
        })
        .run();
  });
  markDataChanged();
  return plan;
};

/**
 * "Use 9 kg": one step on; meeting the target ends the plan as reached. Reads and steps in one
 * transaction, and a plan already moved today or ended isn't stepped again (a double tap)
 */
export const stepPlan = async (
  id: string,
  now = new Date()
): Promise<{ plan: LoadPlan; reached: boolean }> => {
  const today = ymd(now);
  const result = db.transaction(tx => {
    const row = tx.select().from(loadPlanTable).where(eq(loadPlanTable.id, id)).get();
    if (!row) throw new Error(`No load plan ${id}`);
    const old = toPlan(row);
    if (row.archivedAt != null || old.loadSince === today)
      return {
        plan: old,
        reached: row.archivedAt != null && old.loadKg >= old.targetKg,
        changed: false,
      };
    const plan = stepUp(old, today);
    const done = plan.loadKg >= plan.targetKg;
    tx.update(loadPlanTable)
      .set({
        loadKg: plan.loadKg,
        loadSince: plan.loadSince,
        ...(done ? { archivedAt: now.toISOString() } : {}),
      })
      .where(eq(loadPlanTable.id, id))
      .run();
    const event = {
      exerciseId: plan.exerciseId,
      planId: id,
      date: today,
      loadKg: plan.loadKg,
      offer: null,
    };
    tx.insert(loadPlanEventTable)
      .values({ ...event, id: newId(), kind: "stepped" })
      .run();
    if (done)
      tx.insert(loadPlanEventTable)
        .values({ ...event, id: newId(), kind: "reached" })
        .run();
    return { plan, reached: done, changed: true };
  });
  if (result.changed) markDataChanged();
  return { plan: result.plan, reached: result.reached };
};

/** "Stop plan": hides it but keeps the row and its history */
export const stopPlan = async (id: string, now = new Date()) => {
  const plan = await getPlan(id);
  db.transaction(tx => {
    tx.update(loadPlanTable)
      .set({ archivedAt: now.toISOString() })
      .where(eq(loadPlanTable.id, id))
      .run();
    tx.insert(loadPlanEventTable)
      .values({
        id: newId(),
        exerciseId: plan.exerciseId,
        planId: id,
        date: ymd(now),
        kind: "stopped",
        loadKg: plan.loadKg,
        offer: null,
      })
      .run();
  });
  markDataChanged();
};

/** "Not now" on a plan offer */
export const dismissOffer = async (exerciseId: string, offer: Offer, now = new Date()) => {
  await db.insert(loadPlanEventTable).values({
    id: newId(),
    exerciseId,
    planId: null,
    date: ymd(now),
    kind: "offer_dismissed",
    loadKg: null,
    offer,
  });
  markDataChanged();
};

const parseTags = (json: string): string[] => {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
};

/** The exercise's finished workouts on or after a local day, oldest first, as planStatus reads them */
export const loadPlanSessions = async (
  exerciseId: string,
  since: string
): Promise<PlanSession[]> => {
  const rows = (
    await db
      .select({
        weId: workoutExercisesTable.id,
        workoutId: workoutsTable.id,
        startedAt: workoutsTable.startedAt,
        rpe: workoutsTable.rpe,
        targetMin: workoutExercisesTable.targetMin,
        timed: workoutExercisesTable.timed,
        kind: exercisesTable.kind,
      })
      .from(workoutExercisesTable)
      .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
      .innerJoin(exercisesTable, eq(exercisesTable.id, workoutExercisesTable.exerciseId))
      .where(
        and(eq(workoutExercisesTable.exerciseId, exerciseId), eq(workoutsTable.status, "finished"))
      )
      .orderBy(asc(workoutsTable.startedAt), asc(workoutExercisesTable.position))
  ).filter(r => ymd(new Date(r.startedAt)) >= since);
  const sets = await loadSets(rows.map(r => r.weId));

  const sessions: PlanSession[] = [];
  for (const r of rows) {
    // A timed row (warm-up timer) is time only, whatever its exercise's kind
    const kind = (r.timed ? "time" : r.kind) as ExerciseKind;
    const work = (sets.get(r.weId) ?? [])
      .filter(s => !s.warmup && !s.skipped && (s.exerciseId == null || s.exerciseId === exerciseId))
      .map(s => ({
        loadKg: Math.max(0, ...s.segments.map(g => g.loadKg ?? 0)),
        reached: reached(toDraft(s), kind),
        tags: parseTags(s.tags),
        reserve: s.reserve,
      }));
    const same = sessions.at(-1)?.workoutId === r.workoutId ? sessions.at(-1) : undefined;
    if (same) same.sets.push(...work);
    else
      sessions.push({
        workoutId: r.workoutId,
        date: ymd(new Date(r.startedAt)),
        rpe: r.rpe,
        targetMin: r.targetMin,
        sets: work,
      });
  }
  return sessions;
};
