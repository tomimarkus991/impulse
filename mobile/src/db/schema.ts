import { int, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const eventsTable = sqliteTable("event", {
  id: int().primaryKey({ autoIncrement: true }),
  color: text().notNull(),
  locked: int({ mode: "boolean" }),
  start: text().notNull(),
  end: text().notNull(),
  title: text().notNull(),
  // Set when the event was created from a preset. Null for older events (title fallback)
  presetId: int(),
  // Away on a trip: its days don't count as missed or break a streak (workout/trip.ts)
  trip: int({ mode: "boolean" }).notNull().default(false),
  // Busy, quick workouts only (a move): its days don't count as missed or break a streak, and
  // get a quick-workout nudge instead of a lighter one (workout/trip.ts)
  busy: int({ mode: "boolean" }).notNull().default(false),
});

export const presetsTable = sqliteTable("preset", {
  id: int().primaryKey({ autoIncrement: false }),
  title: text().notNull(),
  color: text().notNull(),
  locked: int({ mode: "boolean" }).default(false),
  // Pinned presets show as tiles in the add sheet, ordered by position
  pinned: int({ mode: "boolean" }).notNull().default(false),
  position: int().notNull().default(0),
  // Presets with workout history are archived instead of deleted
  archived: int({ mode: "boolean" }).notNull().default(false),
  // One emoji shown beside the name (utils/presetEmoji); never part of the title
  emoji: text(),
});

export const equipmentTable = sqliteTable("equipment", {
  id: text().primaryKey(),
  type: text().notNull().default("band"),
  name: text().notNull(),
  brand: text(),
  strength: text().notNull(), // light | medium | heavy | extra_heavy
  color: text().notNull(),
  image: text().notNull(), // band-thin | band-medium | band-thick | band-extra-thick
  // Bands are rated as a range ("10–15 kg"): assistKg is the low end, assistKgMax the high end
  assistKg: real(),
  assistKgMax: real(),
  position: int().notNull().default(0),
  archived: int({ mode: "boolean" }).notNull().default(false),
});

export const exercisesTable = sqliteTable("exercise", {
  id: text().primaryKey(),
  name: text().notNull(),
  kind: text().notNull(), // reps | time | duration
  perSide: int({ mode: "boolean" }).notNull().default(false),
  loadStyle: text().notNull().default("bodyweight"), // bodyweight | external
  pattern: text().notNull(),
  areas: text().notNull().default("[]"), // JSON array of body areas
  archived: int({ mode: "boolean" }).notNull().default(false),
  // File name of the user's own photo in <documents>/exercise-images; stays on the phone
  image: text(),
  // Unused until exercise videos have a home (GitHub issue #3)
  video: text(),
  // The rest are null to use the library's (db/exerciseInfo): JSON {primary, secondary}
  muscles: text(),
  gluteParts: text(), // JSON array of glute parts
  equipment: text(), // a filter group (bodyweight, dumbbell…) or the library's own name
  level: text(), // beginner | intermediate | advanced | expert | elite
  instructions: text(), // JSON array of steps; not edited in the app yet (issue #3)
  // JSON array of { of, step }: the harder exercises (ids) this is a step toward, and which step
  // on each. An exercise can be on several ladders. Null to use the library's
  progressions: text(),
  // The kg − / + change by in the set editor (0.5, 1 or 2). Null to use the library's, else 1
  loadStepKg: real(),
  // The seconds − / + change a timed exercise by (5, 15, 30 or 60). Null is 5
  timeStepSec: int(),
  // Off when the user turned warm-up suggestions off for it (the warm-up box's ⋯)
  warmups: int({ mode: "boolean" }).notNull().default(true),
  // The easier ladder step its warm-up is done as, picked in the warm-up box. Null for the default
  // (workout/warmup.ts warmupStep)
  warmupExerciseId: text(),
  // JSON array of up to 2 settings (workout/settings.ts), e.g. a belt notch. Null to use the
  // library's; [] when the user removed them all
  settings: text(),
});

export const templateItemsTable = sqliteTable("template_item", {
  id: text().primaryKey(),
  presetId: int().notNull(),
  exerciseId: text().notNull(),
  position: int().notNull(),
  section: text().notNull().default("main"), // warmup | main | accessory
  supersetGroup: text(),
  sets: int().notNull(),
  targetMin: int(),
  targetMax: int(),
  restSec: int(),
  note: text(),
  // Planned kg: added on top of bodyweight, or held for weighted exercises. Null to use last time's
  loadKg: real(),
  // A kg per set as a JSON list ("[10,12.5,15]"); null when every set has loadKg
  setLoadsKg: text(),
  // Planned bands as a JSON list of each set's equipment ids ('[["a"],["b"]]'), one entry when
  // every set has the same; see workout/setBands. Null to use last time's
  bands: text(),
  // When targetMin/targetMax last changed (ISO); a trigger stamps it on any write that changes them
  // (migration 0055). Null for items not changed since. See workout/targetHint
  targetChangedAt: text(),
  // The other routine's targetChangedAt that "Keep" dismissed, so its hint stays away until it changes again
  targetHintSeenAt: text(),
  // "Not yet" on a progression suggestion: the newest qualifying workout's start (ISO) then; it shows
  // again after 2 newer ones. See workout/progression stepSuggestion
  stepSeenAt: text(),
  // Time only: targetMin/targetMax are seconds per set (per side), whatever the exercise's kind.
  // Set by the warm-up timer on Warm-up rows; see workout/timedRows
  timed: int({ mode: "boolean" }).notNull().default(false),
  // The exercise group (spec 20) this row is a synced copy of; null for a plain row. The group's
  // rows sit next to each other in its order; see db/exerciseGroups
  groupId: text(),
  // The group row this row copies, so a sync keeps the row's kg and bands after a reorder
  groupItemId: text(),
});

/** A set of exercises kept together and added to routines as one block (spec 20). */
export const exerciseGroupTable = sqliteTable("exercise_group", {
  id: text().primaryKey(),
  name: text().notNull(),
  section: text().notNull().default("accessory"), // warmup | main | accessory
  createdAt: text().notNull(),
});

/** A group's exercise: the planning fields of a template_item, without kg, bands or hint stamps. */
export const exerciseGroupItemTable = sqliteTable("exercise_group_item", {
  id: text().primaryKey(),
  groupId: text().notNull(),
  exerciseId: text().notNull(),
  position: int().notNull(),
  sets: int().notNull(),
  targetMin: int(),
  targetMax: int(),
  restSec: int(),
  note: text(),
  // A letter shared within the group; each routine's copy gets a letter free in that routine
  supersetGroup: text(),
  timed: int({ mode: "boolean" }).notNull().default(false),
});

export const workoutsTable = sqliteTable("workout", {
  id: text().primaryKey(),
  eventId: int().unique(),
  presetId: int(),
  status: text().notNull(), // active | finished | cancelled
  startedAt: text().notNull(),
  finishedAt: text(),
  bodyweightKg: real(),
  programLabel: text(),
  note: text(),
  /** Set while the workout is paused; the clock stops until it is resumed */
  pausedAt: text(),
  /** Time spent paused before the current pause, left out of the workout's duration */
  pausedMs: int().notNull().default(0),
  /** JSON [[start, end], …] of each pause, recorded on resume; workouts before it have only pausedMs */
  pauses: text().notNull().default("[]"),
  /** app | notion | log | timer | calendar; see workout/source.ts */
  source: text().notNull().default("app"),
  /** How hard the whole workout was, 1–10; null when not rated (and for Notion workouts) */
  rpe: int(),
  /** How ready the user felt at the start, 1–5 (Wrecked → Great); null when not asked or skipped */
  readiness: int(),
  /** How ready the user felt on coming back from a long pause, 1–5; null when not asked or skipped */
  resumeReadiness: int(),
});

export const workoutExercisesTable = sqliteTable("workout_exercise", {
  id: text().primaryKey(),
  workoutId: text().notNull(),
  exerciseId: text().notNull(),
  position: int().notNull(),
  section: text().notNull().default("main"),
  supersetGroup: text(),
  plannedSets: int().notNull().default(0),
  targetMin: int(),
  targetMax: int(),
  restSec: int(),
  // Copied from the template item at start; overrides last time's kg in the prefilled sets
  targetLoadKg: real(),
  // Copied from the template item's setLoadsKg; null when every set has targetLoadKg
  targetSetLoadsKg: text(),
  // Copied from the template item's bands; overrides last time's bands in the prefilled sets
  targetBands: text(),
  // JSON list of planned rows changed in the set editor but not logged yet; see workout/plannedDrafts
  plannedDrafts: text(),
  status: text().notNull(), // planned | skipped | added
  note: text(),
  // Undo on the progression bump (workout/progression): this workout starts from the unbumped value
  bumpUndone: int({ mode: "boolean" }).notNull().default(false),
  // A guardrail fix's part on this exercise (workout/guardrails/types WeGuardrail JSON); null when none
  guardrail: text(),
  // The warm-up box (workout/warmup): null untouched, "[]" dismissed, else JSON SetDraft[] planned by ＋
  warmupPlan: text(),
  // Time only: targetMin/targetMax are seconds per set (per side), whatever the exercise's kind.
  // Set by the warm-up timer on Warm-up rows; see workout/timedRows
  timed: int({ mode: "boolean" }).notNull().default(false),
  // Added by the welcome-back sheet after a long pause (workout/rewarm): not offered to the routine
  rewarm: int({ mode: "boolean" }).notNull().default(false),
});

export const workoutSetsTable = sqliteTable("workout_set", {
  id: text().primaryKey(),
  workoutExerciseId: text().notNull(),
  position: int().notNull(),
  warmup: int({ mode: "boolean" }).notNull().default(false),
  // Skipped this once: holds its row, has no segments, and counts as neither done nor planned
  skipped: int({ mode: "boolean" }).notNull().default(false),
  completedAt: text().notNull(),
  // JSON array of set tags, e.g. ["hard","pain:elbow"]; see workout/setTags.ts
  tags: text().notNull().default("[]"),
  note: text(),
  // Seconds of the rest timer that ran before this set (see restTimer.restedSec); null when no
  // timer ran, it was under 10 s, or the set is older than this column
  restSec: int(),
  // A warm-up done as an easier ladder step (Pike push-up before Wall HSPU): that exercise's id.
  // Null when the set is the card's own exercise
  exerciseId: text(),
  // JSON { settingId: number | optionId }, the exercise's settings for this set; null when none
  settings: text(),
  // How many more reps the set had left (0, 1, 2, 3 = "3+"); for a hold, the same chip index, the
  // seconds shown come from the time held (workout/reserve). Null when not answered
  reserve: int(),
});

export const workoutSetSegmentsTable = sqliteTable("workout_set_segment", {
  id: text().primaryKey(),
  workoutSetId: text().notNull(),
  position: int().notNull(),
  kind: text().notNull().default("full"), // full | partial | negative
  side: text().notNull().default("both"), // both | left | right
  reps: int(),
  seconds: int(),
  loadKg: real(),
  bands: text().notNull().default("[]"), // JSON [{ equipmentId, wraps }]
  totalKg: real(),
  // A distance exercise's km (in metres) and average heart rate; its time goes in seconds
  distanceM: int(),
  avgHr: int(),
});

/**
 * One spot that hurt on one day, with how much (1–10). A set's pain has setId and workoutId; an
 * injured day's has the outcome's workoutId; pain logged on a day ("Log pain") has neither. An
 * exercise skipped for a spot has workoutId and workoutExerciseId, and its reason. See workout/pain.ts.
 */
export const painTable = sqliteTable("pain", {
  id: text().primaryKey(),
  /** Local day, yyyy-MM-dd */
  date: text().notNull(),
  kind: text().notNull(), // muscle | joint
  part: text().notNull(),
  side: text(), // left | right | null
  score: int().notNull(),
  setId: text(),
  workoutId: text(),
  note: text(),
  /** pain | protect | off | massage; null is pain. Only pain spots hurt: the others store score 0 */
  reason: text(),
  /** Set only on the spots of a skipped exercise ("Skip today") */
  workoutExerciseId: text(),
  /** The body log this spot belongs to (Log pain or a feeling); null for every other row */
  logId: text(),
  /** A fingers spot's fingers, JSON ["thumb", "index", ...]; null is all five (and every other part) */
  digits: text(),
});

/** The user's own achievement goals (achievements spec 3.5); deleting one sets archivedAt. */
export const goalTable = sqliteTable("goal", {
  id: text().primaryKey(),
  exerciseId: text().notNull(),
  metric: text().notNull(), // load | reps | hold | no_band
  /** kg, reps or seconds; 0 for no_band */
  value: real().notNull(),
  /** load: reps at that load; no_band: the reps (or seconds) needed */
  minReps: int(),
  tier: text().notNull(),
  createdAt: text().notNull(),
  archivedAt: text(),
});

/** A tendon plan (spec 30): the exercise's load rises a small step at a time; archivedAt when stopped or reached */
export const loadPlanTable = sqliteTable("load_plan", {
  id: text().primaryKey(),
  exerciseId: text().notNull(),
  loadKg: real().notNull(),
  targetKg: real().notNull(),
  stepKg: real().notNull(),
  weeksPerStep: int().notNull(),
  /** Local day the current load began, yyyy-MM-dd */
  loadSince: text().notNull(),
  createdAt: text().notNull(),
  archivedAt: text(),
});

/** A tendon plan's history line, or a dismissed plan offer (planId null) */
export const loadPlanEventTable = sqliteTable("load_plan_event", {
  id: text().primaryKey(),
  exerciseId: text().notNull(),
  planId: text(),
  /** Local day, yyyy-MM-dd */
  date: text().notNull(),
  kind: text().notNull(), // started | restarted | stepped | reached | stopped | offer_dismissed
  loadKg: real(),
  offer: text(), // flag | pain; only for offer_dismissed
});

/**
 * Pain, a feeling, a massage or feeling unwell logged outside a workout (body log spec). Its
 * spots are pain rows with this logId; deleting or editing a log replaces them in the same
 * transaction (no foreign keys). Unwell has no spots.
 */
export const bodyLogTable = sqliteTable("body_log", {
  id: text().primaryKey(),
  /** Local day it started, yyyy-MM-dd */
  date: text().notNull(),
  kind: text().notNull(), // pain | off | massage | unwell
  cause: text(), // joint_crack | lifting | chores | slept | sport | unknown; null when none picked
  note: text(),
  status: text().notNull(), // ongoing | gone
  lasted: text(), // minutes | hours | day | days; only when gone
  /** Day it was marked gone; null when it was saved as gone */
  goneOn: text(),
  /** A massage's type: deep_tissue | sports | relaxing; null for pain and off */
  massageType: text(),
  /** A massage's intensity, 1–5; null for pain and off */
  intensity: int(),
  /** How unwell: a_bit_off | coming_down | sick; null for every other kind */
  severity: text(),
});

/** What the user did with a guardrail warning (spec 5 section 3.1); the warnings themselves are computed */
export const guardrailActionTable = sqliteTable("guardrail_action", {
  id: text().primaryKey(),
  /** The warning's key, e.g. "volume:vertical_pull" */
  key: text().notNull(),
  kind: text().notNull(), // fix | dismiss | override
  /** JSON Fix (workout/guardrails/types), with easeIn's step and the warning; null for dismiss */
  fix: text(),
  /** The warning's level when the action was taken; a dismissed warning comes back above it */
  level: real().notNull(),
  createdAt: text().notNull(),
  /** End of a dismissal, a deload week or a cap's week; null otherwise */
  until: text(),
  /** The latest workout the fix was written into */
  appliedWorkoutId: text(),
  undoneAt: text(),
});

/** A bodyweight reading (spec 8 §1). Workout bodyweight is separate: it is taken clothed */
export const weighInTable = sqliteTable("weigh_in", {
  id: text().primaryKey(),
  at: text().notNull(),
  kg: real().notNull(),
  source: text().notNull(), // quick | session
  /** Set when source = session; deleting the session sets it to null and keeps the weigh-in */
  measurementSessionId: text(),
});

export const measurementSessionTable = sqliteTable("measurement_session", {
  id: text().primaryKey(),
  at: text().notNull(),
  /** Measured inside 24 h of a workout after "Measure anyway" */
  pumped: int({ mode: "boolean" }).notNull().default(false),
  hoursSinceWorkout: real(),
  note: text(),
});

/** One girth. No foreign keys: deleting a session deletes these in the same transaction */
export const measurementTable = sqliteTable(
  "measurement",
  {
    id: text().primaryKey(),
    sessionId: text().notNull(),
    site: text().notNull(), // a SiteKey from measure/sites
    side: text().notNull(), // left | right | none
    /** First reading */
    cm: real().notNull(),
    /** Second reading from "Measure once more"; the value used is their mean */
    cm2: real(),
  },
  t => [uniqueIndex("measurement_session_site_side").on(t.sessionId, t.site, t.side)]
);

/** One logged meal (roadmap 10): macros read from the user's own AI chat, or typed in */
export const foodLogTable = sqliteTable("food_log", {
  id: text().primaryKey(),
  at: text().notNull(),
  meal: text().notNull(), // breakfast | lunch | dinner | snack
  description: text().notNull(),
  kcal: real().notNull(),
  protein: real().notNull(),
  carbs: real().notNull(),
  fat: real().notNull(),
  source: text().notNull(), // chatgpt | gemini | claude | manual
});

/** One drink of water: the Food today card adds a 250 ml glass, a long press 330 or 500 ml */
export const waterLogTable = sqliteTable("water_log", {
  id: text().primaryKey(),
  at: text().notNull(),
  ml: int().notNull(),
  source: text().notNull().default("app"),
});
