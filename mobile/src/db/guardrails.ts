import { addDays, format } from "date-fns";
import { startOfDay } from "date-fns";
import { and, count, desc, eq, gte, inArray, isNull, like, max, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { DEFAULT_REST_SEC } from "../workout/restInput";
import { startTarget } from "../workout/startTarget";
import { parseAction, parseWeGuardrail, serializeFix } from "../workout/guardrails/actionJson";
import { planFixWrites, type FixWrites } from "../workout/guardrails/applyFix";
import { climbStep, EASE_SPOT_LAST, easierSteps, painSince } from "../workout/guardrails/easeSpot";
import type { Watched } from "../workout/guardrails/index";
import { ymd } from "../workout/guardrails/history";
import type { PlanDay } from "../workout/guardrails/planDays";
import { resolveEventPreset } from "../workout/planWorkout";
import { loadPresets } from "./presets";
import {
  actionsToApply,
  addPositions,
  hasLiveFix,
  inWorkoutOrder,
  lastSetCounts,
  painExercises,
  reapplyAfterUndo,
  replanWorkout,
  supersededEaseIns,
  toPainRow,
} from "../workout/guardrails/storeHelpers";
import type {
  Fix,
  GuardrailAction,
  PainRow,
  Warning,
  WeGuardrail,
} from "../workout/guardrails/types";
import { planSpotDrills } from "../workout/guardrails/spotLock";
import { spotLabel } from "../workout/guardrails/pain";
import type { PainSpot } from "../workout/setTags";
import { spotsToRewarm } from "../workout/rewarm";
import { lockRowsTx } from "./spotLock";
import { spotWarmupFor } from "../workout/spotWarmups";
import { drillSeconds } from "../workout/timedRows";
import { newId } from "./ids";
import { insertWarmupRowsTx } from "./warmupRows";
import type { PainEntry } from "../workout/pain";
import { replaceSkipPain } from "./pain";
import {
  bodyLogTable,
  eventsTable,
  exercisesTable,
  guardrailActionTable,
  loadPlanTable,
  painTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";
import type { ExerciseKind } from "./types";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// ---------- loaders ----------

/**
 * Per exercise, its last set (not skipped) in a warm-up section of a finished workout, in ms.
 * loadProgressSets leaves the warm-up out; the dropped-out rule reads this so an exercise moved
 * to the warm-up doesn't warn.
 */
export const loadWarmupLastDone = async (): Promise<Map<string, number>> => {
  const rows = await db
    .select({ exerciseId: workoutExercisesTable.exerciseId, last: max(workoutsTable.startedAt) })
    .from(workoutSetsTable)
    .innerJoin(
      workoutExercisesTable,
      eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
    )
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(
      and(
        eq(workoutsTable.status, "finished"),
        eq(workoutExercisesTable.section, "warmup"),
        eq(workoutSetsTable.skipped, false)
      )
    )
    .groupBy(workoutExercisesTable.exerciseId);
  return new Map(rows.flatMap(r => (r.last ? [[r.exerciseId, Date.parse(r.last)]] : [])));
};

/**
 * Calendar days from today on with a routine and no workout started for them yet, with the
 * routine's exercises and patterns outside the warm-up (start cards leave the warm-up out too)
 */
export const loadPlanDays = async (now = new Date()): Promise<PlanDay[]> => {
  const [events, presets, items] = await Promise.all([
    db
      .select({
        start: eventsTable.start,
        presetId: eventsTable.presetId,
        title: eventsTable.title,
      })
      .from(eventsTable)
      .leftJoin(workoutsTable, eq(workoutsTable.eventId, eventsTable.id))
      .where(and(gte(eventsTable.start, startOfDay(now).toISOString()), isNull(workoutsTable.id))),
    loadPresets(),
    db
      .select({
        presetId: templateItemsTable.presetId,
        exerciseId: templateItemsTable.exerciseId,
        pattern: exercisesTable.pattern,
      })
      .from(templateItemsTable)
      .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
      .where(ne(templateItemsTable.section, "warmup")),
  ]);
  return events.flatMap(e => {
    const preset = resolveEventPreset(e, presets);
    if (!preset) return [];
    const mine = items.filter(i => i.presetId === preset.id);
    return [
      {
        date: ymd(new Date(e.start)),
        exerciseIds: mine.map(i => i.exerciseId),
        patterns: [...new Set(mine.map(i => i.pattern))],
      },
    ];
  });
};

/** Exercises in the template of a preset that isn't archived: an add-back of one adds nothing */
export const loadTemplateExerciseIds = async (): Promise<Set<string>> => {
  const rows = await db
    .selectDistinct({ exerciseId: templateItemsTable.exerciseId })
    .from(templateItemsTable)
    .innerJoin(presetsTable, eq(presetsTable.id, templateItemsTable.presetId))
    .where(eq(presetsTable.archived, false));
  return new Set(rows.map(r => r.exerciseId));
};

/** Every pain row with the exercise it hurt on: through its set, or its skipped exercise */
export const loadGuardrailPain = async (): Promise<PainRow[]> => {
  const setCard = alias(workoutExercisesTable, "set_card");
  const skipCard = alias(workoutExercisesTable, "skip_card");
  const rows = await db
    .select({
      pain: painTable,
      log: bodyLogTable,
      setExerciseId: workoutSetsTable.exerciseId,
      setCardExerciseId: setCard.exerciseId,
      skipCardExerciseId: skipCard.exerciseId,
    })
    .from(painTable)
    .leftJoin(workoutSetsTable, eq(workoutSetsTable.id, painTable.setId))
    .leftJoin(setCard, eq(setCard.id, workoutSetsTable.workoutExerciseId))
    .leftJoin(skipCard, eq(skipCard.id, painTable.workoutExerciseId))
    .leftJoin(bodyLogTable, eq(bodyLogTable.id, painTable.logId));
  return rows.map(r => toPainRow(r.pain, painExercises(r), r.log));
};

export const loadGuardrailActions = async (): Promise<GuardrailAction[]> =>
  (await db.select().from(guardrailActionTable)).map(parseAction);

// ---------- actions ----------

export const actionsSync = (tx: Pick<typeof db, "select">) =>
  tx.select().from(guardrailActionTable).all().map(parseAction);

export const undoActionTx = (tx: Pick<typeof db, "update">, id: string) =>
  tx
    .update(guardrailActionTable)
    .set({ undoneAt: new Date().toISOString() })
    .where(eq(guardrailActionTable.id, id))
    .run();

/**
 * Queues the warning's fix for the next workout, with the warning beside it (spec 3.1). A cap ends
 * with its week. A new ease-in undoes any live one. Returns the action id, or null without a fix
 * or when this warning's fix is already queued or running (a double tap).
 */
export const queueFix = (warning: Warning | Watched) => {
  const fix = warning.fix;
  if (!fix) return null;
  const id = newId();
  const now = new Date();
  let queued = false;
  db.transaction(tx => {
    const actions = actionsSync(tx);
    if (hasLiveFix(warning.key, actions, now)) return;
    queued = true;
    for (const old of supersededEaseIns(fix, actions, now)) undoActionTx(tx, old);
    tx.insert(guardrailActionTable)
      .values({
        id,
        key: warning.key,
        kind: "fix",
        fix: serializeFix(fix, warning),
        level: warning.level,
        createdAt: now.toISOString(),
        until: fix.kind === "cap" ? fix.weekEnd : null,
        appliedWorkoutId: null,
        undoneAt: null,
      })
      .run();
  });
  if (!queued) return null;
  markDataChanged();
  return id;
};

/** "Dismiss for 7 days" (spec 2.3): it shows again early when its level gets worse */
export const dismissWarning = (key: string, level: number) => {
  const now = new Date();
  db.insert(guardrailActionTable)
    .values({
      id: newId(),
      key,
      kind: "dismiss",
      fix: null,
      level,
      createdAt: now.toISOString(),
      until: addDays(now, 7).toISOString(),
    })
    .run();
  markDataChanged();
};

/**
 * "I've removed this exercise" on a dropped-out warning: a dismissal with no end, which hides it
 * until the exercise is done again (watchList). `level` is the days since it was last done.
 */
export const markRemoved = (key: string, level: number) => {
  db.insert(guardrailActionTable)
    .values({
      id: newId(),
      key,
      kind: "dismiss",
      fix: null,
      level,
      createdAt: new Date().toISOString(),
      until: null,
    })
    .run();
  markDataChanged();
};

/** "Train anyway" on the override sheet: counts as a past time from now on (spec 2.4) */
export const recordOverride = (key: string, level: number) => {
  db.insert(guardrailActionTable)
    .values({
      id: newId(),
      key,
      kind: "override",
      fix: null,
      level,
      createdAt: new Date().toISOString(),
    })
    .run();
  markDataChanged();
};

export const undoAction = (id: string) => {
  undoActionTx(db, id);
  markDataChanged();
};

/**
 * Before a workout that never finished is deleted (cancelled, discarded): the fixes written into
 * it weren't trained, so each goes back to where it was. A one-time fix is queued again; an
 * ease-in steps back and points at the workout before that has it. A finished workout's fixes stay
 * used, so deleting an old workout can't bring back a fix weeks later.
 */
export const reopenFixesTx = (tx: Tx, workoutId: string) => {
  const [w] = tx
    .select({ status: workoutsTable.status })
    .from(workoutsTable)
    .where(eq(workoutsTable.id, workoutId))
    .all();
  if (!w || w.status === "finished") return;
  for (const a of actionsSync(tx))
    if (a.appliedWorkoutId === workoutId && !a.undoneAt && a.fix) stepBackTx(tx, a, workoutId);
};

/** A fix as it was before a workout took a step of it: ease in and ease back in step back */
const stepBack = (fix: Fix): Fix =>
  fix.kind === "easeIn"
    ? { ...fix, step: Math.max(0, fix.step - 1) }
    : fix.kind === "easeSpot"
      ? { ...fix, step: Math.max(1, fix.step - 1) }
      : fix;

/**
 * Takes `workoutId`'s step of the action back: the fix as before it, pointing at the workout
 * before that has it (null: queued again). A deleted workout and an ease back in's workout-wide
 * Undo (spec 2.5: the step doesn't move on for an undone workout) do this.
 */
export const stepBackTx = (tx: Tx, a: GuardrailAction, workoutId: string) => {
  if (!a.fix) return;
  const [before] = tx
    .select({ id: workoutsTable.id })
    .from(workoutExercisesTable)
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(
      and(ne(workoutsTable.id, workoutId), like(workoutExercisesTable.guardrail, `%"${a.id}"%`))
    )
    .orderBy(desc(workoutsTable.startedAt))
    .limit(1)
    .all();
  tx.update(guardrailActionTable)
    .set({ fix: serializeFix(stepBack(a.fix), a.warning), appliedWorkoutId: before?.id ?? null })
    .where(eq(guardrailActionTable.id, a.id))
    .run();
};

// ---------- apply ----------

/**
 * The workout's exercises in workout order, last time's set counts for them and `extraIds`, and
 * the workout's preset with the presets each of `extraIds` had working sets in (an add-back's home)
 */
/**
 * The exercise ids with an active tendon plan (load_plan not archived), read in the transaction:
 * an ease back in leaves them out (planFixWrites)
 */
const plannedIds = (tx: Tx) =>
  new Set(
    tx
      .select({ exerciseId: loadPlanTable.exerciseId })
      .from(loadPlanTable)
      .where(isNull(loadPlanTable.archivedAt))
      .all()
      .map(r => r.exerciseId)
  );

const readPlan = (tx: Tx, workoutId: string, extraIds: string[]) => {
  const rows = inWorkoutOrder(
    tx
      .select({
        id: workoutExercisesTable.id,
        exerciseId: workoutExercisesTable.exerciseId,
        position: workoutExercisesTable.position,
        pattern: exercisesTable.pattern,
        plannedSets: workoutExercisesTable.plannedSets,
        section: workoutExercisesTable.section,
        status: workoutExercisesTable.status,
        guardrail: workoutExercisesTable.guardrail,
      })
      .from(workoutExercisesTable)
      .leftJoin(exercisesTable, eq(exercisesTable.id, workoutExercisesTable.exerciseId))
      .where(eq(workoutExercisesTable.workoutId, workoutId))
      .all()
  );
  const exercises = rows.map(r => ({ ...r, guardrail: parseWeGuardrail(r.guardrail) }));
  const ids = [...new Set([...exercises.map(e => e.exerciseId), ...extraIds])];
  const lastSets = lastSetCounts(
    ids.length
      ? tx
          .select({
            exerciseId: workoutExercisesTable.exerciseId,
            startedAt: workoutsTable.startedAt,
            n: count(),
          })
          .from(workoutSetsTable)
          .innerJoin(
            workoutExercisesTable,
            eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
          )
          .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
          .where(
            and(
              eq(workoutsTable.status, "finished"),
              eq(workoutSetsTable.warmup, false),
              eq(workoutSetsTable.skipped, false),
              ne(workoutExercisesTable.section, "warmup"),
              inArray(workoutExercisesTable.exerciseId, ids)
            )
          )
          .groupBy(workoutExercisesTable.exerciseId, workoutsTable.id)
          .all()
      : []
  );
  const [w] = tx
    .select({ presetId: workoutsTable.presetId })
    .from(workoutsTable)
    .where(eq(workoutsTable.id, workoutId))
    .all();
  const presets = new Map<string, Set<number | null>>();
  if (extraIds.length)
    for (const r of tx
      .selectDistinct({
        exerciseId: workoutExercisesTable.exerciseId,
        presetId: workoutsTable.presetId,
      })
      .from(workoutSetsTable)
      .innerJoin(
        workoutExercisesTable,
        eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
      )
      .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
      .where(
        and(
          eq(workoutsTable.status, "finished"),
          eq(workoutSetsTable.warmup, false),
          eq(workoutSetsTable.skipped, false),
          ne(workoutExercisesTable.section, "warmup"),
          inArray(workoutExercisesTable.exerciseId, extraIds)
        )
      )
      .all()) {
      let set = presets.get(r.exerciseId);
      if (!set) presets.set(r.exerciseId, (set = new Set()));
      set.add(r.presetId);
    }
  return { rows, exercises, lastSets, home: { presetId: w?.presetId ?? null, presets } };
};

/**
 * Per exercise id, the easier step an ease back in swaps it to (easierSteps); empty unless one
 * of `actions` eases a spot, so other fixes read no exercise list
 */
const easierFor = (tx: Tx, ids: string[], actions: GuardrailAction[]) => {
  if (!actions.some(a => a.fix?.kind === "easeSpot")) return new Map<string, string>();
  const all = tx
    .select({
      id: exercisesTable.id,
      kind: exercisesTable.kind,
      archived: exercisesTable.archived,
      progressions: exercisesTable.progressions,
    })
    .from(exercisesTable)
    .all();
  return easierSteps(ids, all);
};

/**
 * The ease back in actions' steps for the next workout (spec 2.5): pain on the spot since the
 * last eased workout moves one back; a 6 or more or a body log still there ends the climb, which
 * is written here (step past the last), so the pain warning offers its skip again
 */
const climbTx = (tx: Tx, live: GuardrailAction[]): GuardrailAction[] => {
  if (!live.some(a => a.fix?.kind === "easeSpot")) return live;
  const rows = tx
    .select({ pain: painTable, log: bodyLogTable })
    .from(painTable)
    .leftJoin(bodyLogTable, eq(bodyLogTable.id, painTable.logId))
    .all()
    .map(r => toPainRow(r.pain, { exerciseId: null, stepExerciseId: null }, r.log));
  return live.flatMap((a): GuardrailAction[] => {
    if (a.fix?.kind !== "easeSpot") return [a];
    const [w] = a.appliedWorkoutId
      ? tx
          .select({ startedAt: workoutsTable.startedAt })
          .from(workoutsTable)
          .where(eq(workoutsTable.id, a.appliedWorkoutId))
          .all()
      : [];
    const since = w
      ? { workoutId: a.appliedWorkoutId, date: ymd(new Date(w.startedAt)) }
      : { workoutId: null, date: ymd(new Date(a.createdAt)) };
    const step = climbStep(a.fix.step, painSince(rows, a.fix.spot, since));
    if (step == null) {
      tx.update(guardrailActionTable)
        .set({ fix: serializeFix({ ...a.fix, step: EASE_SPOT_LAST + 1 }, a.warning) })
        .where(eq(guardrailActionTable.id, a.id))
        .run();
      return [];
    }
    return [{ ...a, fix: { ...a.fix, step } }];
  });
};

const addBackIds = (actions: GuardrailAction[]) =>
  actions.flatMap(a => (a.fix?.kind === "addBack" ? [a.fix.exerciseId] : []));

const json = (g: WeGuardrail) => JSON.stringify(g);

/** An ease back in's easier steps: the card switches whole, as "Change step" does before a set */
const writeSwaps = (tx: Tx, swaps: FixWrites["swaps"]) => {
  for (const s of swaps)
    tx.update(workoutExercisesTable)
      .set({ exerciseId: s.exerciseId })
      .where(eq(workoutExercisesTable.id, s.weId))
      .run();
};

/** The phone's library entries for a spot's drills: id → kind and per side */
const spotDrillLibrary = (tx: Tx, ids: string[]) =>
  new Map(
    tx
      .select({ id: exercisesTable.id, kind: exercisesTable.kind, perSide: exercisesTable.perSide })
      .from(exercisesTable)
      .where(inArray(exercisesTable.id, ids))
      .all()
      .map(e => [e.id, e])
  );

/** The guardrail JSON of a spot drill an ease back in added and requires */
const spotDrillJson = (actionId: string) =>
  json({
    actionIds: [actionId],
    plannedSetsBefore: 1,
    loadPct: null,
    noBump: false,
    added: true,
    addedBy: actionId,
    skipped: false,
    undone: false,
    drill: true,
  });

/**
 * An ease back in's spot drills, required before its exercises (spec 2.5): first in Warm-up,
 * added with the action's id so Undo finds them. Drills the user has in Warm-up already become
 * the required ones; drills the phone's library lacks are left out. Writing again adds nothing.
 */
const writeSpotDrills = (tx: Tx, workoutId: string, actionId: string, fix: Fix) => {
  if (fix.kind !== "easeSpot") return;
  const drills = spotWarmupFor(fix.spot)?.drills ?? [];
  if (!drills.length) return;
  const library = spotDrillLibrary(
    tx,
    drills.map(d => d.exerciseId)
  );
  const rows = tx
    .select({
      id: workoutExercisesTable.id,
      exerciseId: workoutExercisesTable.exerciseId,
      section: workoutExercisesTable.section,
      plannedSets: workoutExercisesTable.plannedSets,
      guardrail: workoutExercisesTable.guardrail,
    })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, workoutId))
    .all()
    .map(r => ({ ...r, guardrail: parseWeGuardrail(r.guardrail) }));
  const ids = drills.map(d => d.exerciseId).filter(id => library.has(id));
  const { marks, inserts } = planSpotDrills(rows, ids, actionId);
  for (const m of marks)
    tx.update(workoutExercisesTable)
      .set({ guardrail: json(m.guardrail) })
      .where(eq(workoutExercisesTable.id, m.weId))
      .run();
  const target = new Map(drills.map(d => [d.exerciseId, d.target]));
  insertWarmupRowsTx(
    tx,
    workoutId,
    inserts.map(id => {
      const e = library.get(id)!;
      return { exerciseId: id, target: drillSeconds(target.get(id)!, e.kind, e.perSide) };
    }),
    spotDrillJson(actionId)
  );
};

/**
 * After a long pause: each live ease back in with an eased exercise left gets its spot drills
 * again, as new required rows, so its exercises lock until they are done or skipped (pause-resume
 * spec §1). Not writeSpotDrills: that one counts the morning's drills and adds nothing. Every
 * action goes in, as spotLocks takes them: spotsToRewarm ties each to this workout's rows.
 * Returns the spots' labels, for the sheet's "Knee: spot warm-up added again".
 */
export const rewarmSpotDrills = (workoutId: string): string[] => {
  const labels = db.transaction(tx => {
    const rows = lockRowsTx(tx, workoutId);
    const out: string[] = [];
    for (const a of spotsToRewarm(rows, actionsSync(tx))) {
      if (a.fix?.kind !== "easeSpot") continue;
      const drills = spotWarmupFor(a.fix.spot)?.drills ?? [];
      const library = spotDrillLibrary(
        tx,
        drills.map(d => d.exerciseId)
      );
      const kept = drills.filter(d => library.has(d.exerciseId));
      if (!kept.length) continue;
      insertWarmupRowsTx(
        tx,
        workoutId,
        kept.map(d => {
          const e = library.get(d.exerciseId)!;
          return { exerciseId: d.exerciseId, target: drillSeconds(d.target, e.kind, e.perSide) };
        }),
        spotDrillJson(a.id),
        true
      );
      out.push(spotLabel({ ...a.fix.spot, side: null } as PainSpot));
    }
    return out;
  });
  if (labels.length) markDataChanged();
  return labels;
};

/** Writes a plan into the workout and moves its actions on */
const writeFixes = (
  tx: Tx,
  workoutId: string,
  rows: { section: string; position: number }[],
  writes: FixWrites,
  actions: GuardrailAction[],
  now: Date
) => {
  for (const u of writes.updates)
    tx.update(workoutExercisesTable)
      .set({ plannedSets: u.plannedSets, guardrail: json(u.guardrail) })
      .where(eq(workoutExercisesTable.id, u.weId))
      .run();
  writeSwaps(tx, writes.swaps);

  if (writes.adds.length) {
    const kinds = new Map(
      tx
        .select({ id: exercisesTable.id, kind: exercisesTable.kind })
        .from(exercisesTable)
        .where(
          inArray(
            exercisesTable.id,
            writes.adds.map(a => a.exerciseId)
          )
        )
        .all()
        .map(e => [e.id, e.kind as ExerciseKind])
    );
    const positions = addPositions(rows, writes.adds.length);
    tx.insert(workoutExercisesTable)
      .values(
        writes.adds.map((a, i) => ({
          id: newId(),
          workoutId,
          exerciseId: a.exerciseId,
          position: positions[i],
          section: "main",
          supersetGroup: null,
          plannedSets: a.plannedSets,
          ...startTarget(kinds.get(a.exerciseId) ?? "reps"),
          restSec: DEFAULT_REST_SEC,
          status: "added",
          guardrail: json(a.guardrail),
        }))
      )
      .run();
  }

  if (writes.skips.length) {
    const [w] = tx
      .select({ startedAt: workoutsTable.startedAt })
      .from(workoutsTable)
      .where(eq(workoutsTable.id, workoutId))
      .all();
    const date = format(w ? new Date(w.startedAt) : now, "yyyy-MM-dd");
    for (const s of writes.skips) {
      tx.update(workoutExercisesTable)
        .set({ status: "skipped", guardrail: json(s.guardrail) })
        .where(eq(workoutExercisesTable.id, s.weId))
        .run();
      replaceSkipPain(
        tx,
        { id: s.weId, workoutId, date },
        // The fix keeps the spot as the pain rule read it from the pain table
        { reason: "protect", spots: [{ ...s.spot, score: 0 } as PainEntry] }
      );
    }
  }

  // An ease back in that eased exercises here brings its spot's drills (spec 2.5)
  for (const a of writes.applied) writeSpotDrills(tx, workoutId, a.id, a.fix);

  const byId = new Map(actions.map(a => [a.id, a]));
  for (const a of writes.applied)
    tx.update(guardrailActionTable)
      .set({
        fix: serializeFix(a.fix, byId.get(a.id)?.warning),
        appliedWorkoutId: workoutId,
        // A deload's week, from its first workout (spec 3.1)
        ...(a.fix.kind === "deload" ? { until: a.fix.until } : {}),
      })
      .where(eq(guardrailActionTable.id, a.id))
      .run();
};

/**
 * Writes the live fixes into a just-started workout (spec 2.2). Synchronous, so it runs inside
 * startWorkout's transaction. Actions already written into this workout are left out; with
 * `onlyActionId`, only that one is written (a fix tapped on a start card).
 */
export const applyGuardrailFixes = (tx: Tx, workoutId: string, onlyActionId?: string) => {
  const now = new Date();
  const live = climbTx(tx, actionsToApply(actionsSync(tx), workoutId, now, onlyActionId));
  if (!live.length) return;
  const { rows, exercises, lastSets, home } = readPlan(tx, workoutId, addBackIds(live));
  const easier = easierFor(
    tx,
    exercises.map(e => e.exerciseId),
    live
  );
  const writes = planFixWrites(exercises, live, lastSets, now, plannedIds(tx), home, easier);
  writeFixes(tx, workoutId, rows, writes, live, now);
};

/**
 * A new ease-in tapped on a start card after the old one (now undone) was written into this
 * workout: the exercises' sets go back to before the fixes, and the fixes written here run again
 * with the new one (replanWorkout)
 */
export const replanGuardrailFixes = (tx: Tx, workoutId: string, newActionId: string) => {
  const now = new Date();
  const actions = actionsSync(tx);
  const { rows, exercises, lastSets } = readPlan(tx, workoutId, addBackIds(actions));
  // An easier step is replanned from the exercise it stands in for
  const ids = exercises.map(e => e.guardrail?.swappedFrom ?? e.exerciseId);
  const { resets, writes } = replanWorkout(
    exercises,
    actions,
    workoutId,
    newActionId,
    lastSets,
    now,
    plannedIds(tx),
    easierFor(tx, ids, actions)
  );
  for (const r of resets)
    tx.update(workoutExercisesTable)
      .set({
        plannedSets: r.plannedSets,
        guardrail: json(r.guardrail),
        ...(r.exerciseId ? { exerciseId: r.exerciseId } : {}),
      })
      .where(eq(workoutExercisesTable.id, r.weId))
      .run();
  writeFixes(tx, workoutId, rows, writes, actions, now);
};

/** After a workout-wide Undo: the other per-exercise fixes go back on the exercises it restored */
export const reapplyFixesTx = (tx: Tx, workoutId: string, weIds: string[]) => {
  const { exercises, lastSets } = readPlan(tx, workoutId, []);
  const actions = actionsSync(tx);
  const { updates, swaps } = reapplyAfterUndo(
    exercises,
    actions,
    workoutId,
    weIds,
    lastSets,
    new Date(),
    plannedIds(tx),
    easierFor(
      tx,
      exercises.map(e => e.exerciseId),
      actions
    )
  );
  for (const u of updates)
    tx.update(workoutExercisesTable)
      .set({ plannedSets: u.plannedSets, guardrail: json(u.guardrail) })
      .where(eq(workoutExercisesTable.id, u.weId))
      .run();
  writeSwaps(tx, swaps);
};
