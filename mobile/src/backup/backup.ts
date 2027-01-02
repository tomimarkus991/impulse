import type {
  SelectBodyLog,
  SelectEquipment,
  SelectEvent,
  SelectExercise,
  SelectExerciseGroup,
  SelectExerciseGroupItem,
  SelectFoodLog,
  SelectGoal,
  SelectGuardrailAction,
  SelectLoadPlan,
  SelectLoadPlanEvent,
  SelectMeasurement,
  SelectMeasurementSession,
  SelectPain,
  SelectPreset,
  SelectTemplateItem,
  SelectWaterLog,
  SelectWeighIn,
  SelectWorkout,
  SelectWorkoutExercise,
  SelectWorkoutSet,
  SelectWorkoutSetSegment,
} from "../db/types";
import { FOOD_SOURCES, MEALS } from "../food/meals";
import { SITE_KEYS } from "../measure/sites";
import { SEVERITIES } from "../workout/bodyLog";
import { MASSAGE_TYPES } from "../workout/massage";
import { sourceByDate } from "../workout/source";

export const BACKUP_APP = "impulse";
export const BACKUP_VERSION = 14;

export type WorkoutData = {
  equipment: SelectEquipment[];
  exercises: SelectExercise[];
  templateItems: SelectTemplateItem[];
  workouts: SelectWorkout[];
  workoutExercises: SelectWorkoutExercise[];
  workoutSets: SelectWorkoutSet[];
  workoutSetSegments: SelectWorkoutSetSegment[];
  pain: SelectPain[];
  goals: SelectGoal[];
  guardrailActions: SelectGuardrailAction[];
  bodyLogs: SelectBodyLog[];
  weighIns: SelectWeighIn[];
  measurementSessions: SelectMeasurementSession[];
  measurements: SelectMeasurement[];
  exerciseGroups: SelectExerciseGroup[];
  exerciseGroupItems: SelectExerciseGroupItem[];
  loadPlans: SelectLoadPlan[];
  loadPlanEvents: SelectLoadPlanEvent[];
  foodLogs: SelectFoodLog[];
  waterLogs: SelectWaterLog[];
};

export type Backup = WorkoutData & {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  /** Version of the parsed file. Restore reseeds exercises after a v1 file. Not serialised meaningfully. */
  sourceVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
  exportedAt: string;
  events: SelectEvent[];
  presets: SelectPreset[];
};

export const emptyWorkoutData = (): WorkoutData => ({
  equipment: [],
  exercises: [],
  templateItems: [],
  workouts: [],
  workoutExercises: [],
  workoutSets: [],
  workoutSetSegments: [],
  pain: [],
  goals: [],
  guardrailActions: [],
  bodyLogs: [],
  weighIns: [],
  measurementSessions: [],
  measurements: [],
  exerciseGroups: [],
  exerciseGroupItems: [],
  loadPlans: [],
  loadPlanEvents: [],
  foodLogs: [],
  waterLogs: [],
});

export class BackupError extends Error {}

export const createBackup = (
  events: SelectEvent[],
  presets: SelectPreset[],
  now: Date,
  workoutData: WorkoutData = emptyWorkoutData()
): Backup => ({
  app: BACKUP_APP,
  version: BACKUP_VERSION,
  sourceVersion: BACKUP_VERSION,
  exportedAt: now.toISOString(),
  events,
  presets,
  ...workoutData,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const fail = (message: string): never => {
  throw new BackupError(message);
};

const isDate = (value: unknown): value is string =>
  typeof value === "string" && !isNaN(Date.parse(value));

const str = (value: unknown) => (typeof value === "string" ? value : null);
const num = (value: unknown) => (typeof value === "number" ? value : null);
const bool = (value: unknown) => value === true;

/** Checks the fields a row can't do without; returns the record for further mapping. */
const requireFields = (
  label: string,
  value: unknown,
  index: number,
  fields: Record<string, "string" | "number" | "date">
): Record<string, unknown> => {
  if (!isRecord(value)) return fail(`${label} ${index + 1} is not an object`);

  for (const [field, type] of Object.entries(fields)) {
    const v = value[field];
    const ok = type === "date" ? isDate(v) : typeof v === type;
    if (!ok) {
      return fail(
        type === "date"
          ? `${label} ${index + 1} has an invalid ${field}`
          : `${label} ${index + 1} has no ${field}`
      );
    }
  }
  return value;
};

const parseEvent = (value: unknown, index: number): SelectEvent => {
  if (!isRecord(value)) return fail(`Event ${index + 1} is not an object`);

  const { id, color, locked, start, end, title, presetId, trip, busy } = value;

  if (typeof id !== "number") return fail(`Event ${index + 1} has no id`);
  if (typeof color !== "string") return fail(`Event ${index + 1} has no colour`);
  if (typeof title !== "string") return fail(`Event ${index + 1} has no title`);
  if (!isDate(start)) return fail(`Event ${index + 1} has an invalid start`);
  if (!isDate(end)) return fail(`Event ${index + 1} has an invalid end`);

  return {
    id,
    color,
    locked: locked === true,
    start,
    end,
    title,
    presetId: num(presetId),
    trip: trip === true,
    busy: busy === true,
  };
};

const parsePreset = (value: unknown, index: number): SelectPreset => {
  if (!isRecord(value)) return fail(`Preset ${index + 1} is not an object`);

  const { id, title, color, locked, pinned, position, archived, emoji } = value;

  if (typeof id !== "number") return fail(`Preset ${index + 1} has no id`);
  if (typeof title !== "string") return fail(`Preset ${index + 1} has no title`);
  if (typeof color !== "string") return fail(`Preset ${index + 1} has no colour`);

  return {
    id,
    title,
    color,
    locked: locked === true,
    pinned: pinned === true,
    position: typeof position === "number" ? position : 0,
    archived: archived === true,
    // Absent in backups made before presets had one
    emoji: typeof emoji === "string" && emoji ? emoji : null,
  };
};

const parseEquipment = (value: unknown, i: number): SelectEquipment => {
  const r = requireFields("Equipment", value, i, {
    id: "string",
    name: "string",
    strength: "string",
    color: "string",
    image: "string",
  });
  return {
    id: r.id as string,
    type: str(r.type) ?? "band",
    name: r.name as string,
    brand: str(r.brand),
    strength: r.strength as string,
    color: r.color as string,
    image: r.image as string,
    assistKg: num(r.assistKg),
    // Absent in v2 backups made before bands had a range
    assistKgMax: num(r.assistKgMax),
    position: num(r.position) ?? 0,
    archived: bool(r.archived),
  };
};

export const parseExercise = (value: unknown, i: number): SelectExercise => {
  const r = requireFields("Exercise", value, i, {
    id: "string",
    name: "string",
    kind: "string",
    pattern: "string",
  });
  return {
    id: r.id as string,
    name: r.name as string,
    kind: r.kind as string,
    perSide: bool(r.perSide),
    loadStyle: str(r.loadStyle) ?? "bodyweight",
    pattern: r.pattern as string,
    areas: str(r.areas) ?? "[]",
    archived: bool(r.archived),
    // A photo's file name; the file itself stays on the phone that took it
    image: str(r.image) ?? null,
    // Absent in backups made before exercises had their own details: the library's are used
    video: str(r.video) ?? null,
    muscles: str(r.muscles) ?? null,
    gluteParts: str(r.gluteParts) ?? null,
    equipment: str(r.equipment) ?? null,
    level: str(r.level) ?? null,
    instructions: str(r.instructions) ?? null,
    // Absent in backups made before progressions: the library's are used
    progressions: str(r.progressions) ?? null,
    // Absent in backups made before the kg step: the library's is used
    loadStepKg: num(r.loadStepKg),
    timeStepSec: num(r.timeStepSec),
    // Absent in backups made before warm-up suggestions could be turned off: on
    warmups: r.warmups !== false,
    // Absent in backups made before warm-ups on easier ladder steps: the default step
    warmupExerciseId: str(r.warmupExerciseId),
    // Absent from backups made before exercise settings (spec 26)
    settings: str(r.settings),
  };
};

const parseTemplateItem = (value: unknown, i: number): SelectTemplateItem => {
  const r = requireFields("Template item", value, i, {
    id: "string",
    presetId: "number",
    exerciseId: "string",
    position: "number",
    sets: "number",
  });
  return {
    id: r.id as string,
    presetId: r.presetId as number,
    exerciseId: r.exerciseId as string,
    position: r.position as number,
    section: str(r.section) ?? "main",
    supersetGroup: str(r.supersetGroup),
    sets: r.sets as number,
    targetMin: num(r.targetMin),
    targetMax: num(r.targetMax),
    restSec: num(r.restSec),
    note: str(r.note),
    loadKg: num(r.loadKg),
    // Absent in backups made before a kg per set
    setLoadsKg: str(r.setLoadsKg),
    // Absent in backups made before routines planned bands
    bands: str(r.bands),
    // Absent in backups made before the cross-routine target hint
    targetChangedAt: str(r.targetChangedAt),
    targetHintSeenAt: str(r.targetHintSeenAt),
    // Absent in backups made before progression suggestions
    stepSeenAt: str(r.stepSeenAt),
    // Absent in backups made before the warm-up timer
    timed: bool(r.timed),
    // Absent before version 10: a plain row
    groupId: str(r.groupId),
    groupItemId: str(r.groupItemId),
  };
};

const GROUP_SECTIONS = ["warmup", "main", "accessory"];

const parseExerciseGroup = (value: unknown, i: number): SelectExerciseGroup => {
  const r = requireFields("Exercise group", value, i, {
    id: "string",
    name: "string",
    section: "string",
    createdAt: "date",
  });
  if (!GROUP_SECTIONS.includes(r.section as string))
    return fail(`Exercise group ${i + 1} has an unknown section`);
  return {
    id: r.id as string,
    name: r.name as string,
    section: r.section as string,
    createdAt: r.createdAt as string,
  };
};

const parseExerciseGroupItem = (value: unknown, i: number): SelectExerciseGroupItem => {
  const r = requireFields("Exercise group item", value, i, {
    id: "string",
    groupId: "string",
    exerciseId: "string",
    position: "number",
    sets: "number",
  });
  return {
    id: r.id as string,
    groupId: r.groupId as string,
    exerciseId: r.exerciseId as string,
    position: r.position as number,
    sets: r.sets as number,
    targetMin: num(r.targetMin),
    targetMax: num(r.targetMax),
    restSec: num(r.restSec),
    note: str(r.note),
    supersetGroup: str(r.supersetGroup),
    timed: bool(r.timed),
  };
};

const parseWorkout = (value: unknown, i: number): SelectWorkout => {
  const r = requireFields("Workout", value, i, {
    id: "string",
    status: "string",
    startedAt: "date",
  });
  return {
    id: r.id as string,
    eventId: num(r.eventId),
    presetId: num(r.presetId),
    status: r.status as string,
    startedAt: r.startedAt as string,
    finishedAt: str(r.finishedAt),
    bodyweightKg: num(r.bodyweightKg),
    programLabel: str(r.programLabel),
    note: str(r.note),
    // Absent in backups made before workouts could pause
    pausedAt: str(r.pausedAt),
    pausedMs: num(r.pausedMs) ?? 0,
    // Absent in backups made before each pause was recorded
    pauses: str(r.pauses) ?? "[]",
    // Absent in backups made before workouts had a source
    source: str(r.source) ?? sourceByDate(r.startedAt as string),
    // Absent in backups made before check-ins
    rpe: num(r.rpe),
    readiness: num(r.readiness),
    // Absent in backups made before long pauses asked again
    resumeReadiness: num(r.resumeReadiness),
  };
};

const parseWorkoutExercise = (value: unknown, i: number): SelectWorkoutExercise => {
  const r = requireFields("Workout exercise", value, i, {
    id: "string",
    workoutId: "string",
    exerciseId: "string",
    position: "number",
    status: "string",
  });
  return {
    id: r.id as string,
    workoutId: r.workoutId as string,
    exerciseId: r.exerciseId as string,
    position: r.position as number,
    section: str(r.section) ?? "main",
    supersetGroup: str(r.supersetGroup),
    plannedSets: num(r.plannedSets) ?? 0,
    targetMin: num(r.targetMin),
    targetMax: num(r.targetMax),
    restSec: num(r.restSec),
    targetLoadKg: num(r.targetLoadKg),
    targetSetLoadsKg: str(r.targetSetLoadsKg),
    targetBands: str(r.targetBands),
    plannedDrafts: str(r.plannedDrafts),
    status: r.status as string,
    note: str(r.note),
    bumpUndone: bool(r.bumpUndone),
    // Absent in backups made before the warm-up box
    warmupPlan: str(r.warmupPlan),
    // Absent before version 5
    guardrail: str(r.guardrail),
    // Absent in backups made before the warm-up timer
    timed: bool(r.timed),
    // Absent in backups made before re-warm rows
    rewarm: bool(r.rewarm),
  };
};

const parseWorkoutSet = (value: unknown, i: number): SelectWorkoutSet => {
  const r = requireFields("Set", value, i, {
    id: "string",
    workoutExerciseId: "string",
    position: "number",
    completedAt: "date",
  });
  return {
    id: r.id as string,
    workoutExerciseId: r.workoutExerciseId as string,
    position: r.position as number,
    warmup: bool(r.warmup),
    skipped: bool(r.skipped),
    completedAt: r.completedAt as string,
    tags: str(r.tags) ?? "[]",
    note: str(r.note),
    // Absent from backups made before sets kept their rest
    restSec: num(r.restSec),
    // Absent from backups made before warm-ups on easier ladder steps: the card's own exercise
    exerciseId: str(r.exerciseId),
    // Absent from backups made before exercise settings (spec 26)
    settings: str(r.settings),
    // Absent from backups made before reps in reserve (spec 33)
    reserve: num(r.reserve),
  };
};

const parseSegment = (value: unknown, i: number): SelectWorkoutSetSegment => {
  const r = requireFields("Segment", value, i, {
    id: "string",
    workoutSetId: "string",
    position: "number",
  });
  return {
    id: r.id as string,
    workoutSetId: r.workoutSetId as string,
    position: r.position as number,
    kind: str(r.kind) ?? "full",
    side: str(r.side) ?? "both",
    reps: num(r.reps),
    seconds: num(r.seconds),
    loadKg: num(r.loadKg),
    bands: str(r.bands) ?? "[]",
    totalKg: num(r.totalKg),
    // Absent in backups made before distance exercises
    distanceM: num(r.distanceM),
    avgHr: num(r.avgHr),
  };
};

const parsePain = (value: unknown, i: number): SelectPain => {
  const r = requireFields("Pain", value, i, {
    id: "string",
    date: "string",
    kind: "string",
    part: "string",
    score: "number",
  });
  return {
    id: r.id as string,
    date: r.date as string,
    kind: r.kind as string,
    part: r.part as string,
    side: str(r.side),
    score: r.score as number,
    setId: str(r.setId),
    workoutId: str(r.workoutId),
    note: str(r.note),
    // Absent from backups made before skip reasons: null reads as pain
    reason: str(r.reason),
    workoutExerciseId: str(r.workoutExerciseId),
    // Absent before version 6
    logId: str(r.logId),
    // Absent in backups made before the finger picker: all fingers
    digits: str(r.digits),
  };
};

const GOAL_METRICS = ["load", "reps", "hold", "no_band"];

const parseGoal = (value: unknown, i: number): SelectGoal => {
  const r = requireFields("Goal", value, i, {
    id: "string",
    exerciseId: "string",
    metric: "string",
    value: "number",
    tier: "string",
    createdAt: "date",
  });
  if (!GOAL_METRICS.includes(r.metric as string)) {
    return fail(`Goal ${i + 1} has an unknown metric`);
  }
  return {
    id: r.id as string,
    exerciseId: r.exerciseId as string,
    metric: r.metric as string,
    value: r.value as number,
    minReps: num(r.minReps),
    tier: r.tier as string,
    createdAt: r.createdAt as string,
    archivedAt: str(r.archivedAt),
  };
};

const GUARDRAIL_ACTION_KINDS = ["fix", "dismiss", "override"];

const parseGuardrailAction = (value: unknown, i: number): SelectGuardrailAction => {
  const r = requireFields("Guardrail action", value, i, {
    id: "string",
    key: "string",
    kind: "string",
    level: "number",
    createdAt: "date",
  });
  if (!GUARDRAIL_ACTION_KINDS.includes(r.kind as string)) {
    return fail(`Guardrail action ${i + 1} has an unknown kind`);
  }
  return {
    id: r.id as string,
    key: r.key as string,
    kind: r.kind as string,
    fix: str(r.fix),
    level: r.level as number,
    createdAt: r.createdAt as string,
    until: str(r.until),
    appliedWorkoutId: str(r.appliedWorkoutId),
    undoneAt: str(r.undoneAt),
  };
};

// Massage since version 7, unwell since version 8
const BODY_LOG_KINDS = ["pain", "off", "massage", "unwell"];
const BODY_LOG_STATUSES = ["ongoing", "gone"];

const parseBodyLog = (value: unknown, i: number): SelectBodyLog => {
  const r = requireFields("Body log", value, i, {
    id: "string",
    date: "string",
    kind: "string",
    status: "string",
  });
  if (!BODY_LOG_KINDS.includes(r.kind as string))
    return fail(`Body log ${i + 1} has an unknown kind`);
  if (!BODY_LOG_STATUSES.includes(r.status as string)) {
    return fail(`Body log ${i + 1} has an unknown status`);
  }
  // Absent before version 7: null, as for every pain and feels-off log
  const massageType = str(r.massageType);
  const intensity = num(r.intensity);
  if (massageType != null && !(MASSAGE_TYPES as readonly string[]).includes(massageType))
    return fail(`Body log ${i + 1} has an unknown massage type`);
  if (intensity != null && !(Number.isInteger(intensity) && intensity >= 1 && intensity <= 5))
    return fail(`Body log ${i + 1} has an intensity outside 1-5`);
  // Absent before version 8: null, as for every log but Unwell
  const severity = str(r.severity);
  if (severity != null && !(SEVERITIES as readonly string[]).includes(severity))
    return fail(`Body log ${i + 1} has an unknown severity`);
  return {
    id: r.id as string,
    date: r.date as string,
    kind: r.kind as string,
    cause: str(r.cause),
    note: str(r.note),
    status: r.status as string,
    lasted: str(r.lasted),
    goneOn: str(r.goneOn),
    massageType,
    intensity,
    severity,
  };
};

const WEIGH_IN_SOURCES = ["quick", "session"];
const SIDES = ["left", "right", "none"];

const parseWeighIn = (value: unknown, i: number): SelectWeighIn => {
  const r = requireFields("Weigh-in", value, i, {
    id: "string",
    at: "date",
    kg: "number",
    source: "string",
  });
  if (!WEIGH_IN_SOURCES.includes(r.source as string))
    return fail(`Weigh-in ${i + 1} has an unknown source`);
  if (!((r.kg as number) >= 20 && (r.kg as number) <= 300))
    return fail(`Weigh-in ${i + 1} has a kg outside 20-300`);
  return {
    id: r.id as string,
    at: r.at as string,
    kg: r.kg as number,
    source: r.source as string,
    measurementSessionId: str(r.measurementSessionId),
  };
};

const parseMeasurementSession = (value: unknown, i: number): SelectMeasurementSession => {
  const r = requireFields("Measurement session", value, i, { id: "string", at: "date" });
  return {
    id: r.id as string,
    at: r.at as string,
    pumped: bool(r.pumped),
    hoursSinceWorkout: num(r.hoursSinceWorkout),
    note: str(r.note),
  };
};

const inCmRange = (cm: number) => cm >= 5 && cm <= 250;

const parseMeasurement = (value: unknown, i: number): SelectMeasurement => {
  const r = requireFields("Measurement", value, i, {
    id: "string",
    sessionId: "string",
    site: "string",
    side: "string",
    cm: "number",
  });
  if (!(SITE_KEYS as readonly string[]).includes(r.site as string))
    return fail(`Measurement ${i + 1} has an unknown site`);
  if (!SIDES.includes(r.side as string)) return fail(`Measurement ${i + 1} has an unknown side`);
  const cm2 = num(r.cm2);
  if (!inCmRange(r.cm as number) || (cm2 != null && !inCmRange(cm2)))
    return fail(`Measurement ${i + 1} has a cm outside 5-250`);
  return {
    id: r.id as string,
    sessionId: r.sessionId as string,
    site: r.site as string,
    side: r.side as string,
    cm: r.cm as number,
    cm2,
  };
};

const parseLoadPlan = (value: unknown, i: number): SelectLoadPlan => {
  const r = requireFields("Load plan", value, i, {
    id: "string",
    exerciseId: "string",
    loadKg: "number",
    targetKg: "number",
    stepKg: "number",
    weeksPerStep: "number",
    loadSince: "string",
    createdAt: "date",
  });
  return {
    id: r.id as string,
    exerciseId: r.exerciseId as string,
    loadKg: r.loadKg as number,
    targetKg: r.targetKg as number,
    stepKg: r.stepKg as number,
    weeksPerStep: r.weeksPerStep as number,
    loadSince: r.loadSince as string,
    createdAt: r.createdAt as string,
    archivedAt: str(r.archivedAt),
  };
};

const LOAD_PLAN_EVENT_KINDS = [
  "started",
  "restarted",
  "stepped",
  "reached",
  "stopped",
  "offer_dismissed",
];

const parseLoadPlanEvent = (value: unknown, i: number): SelectLoadPlanEvent => {
  const r = requireFields("Load plan event", value, i, {
    id: "string",
    exerciseId: "string",
    date: "string",
    kind: "string",
  });
  if (!LOAD_PLAN_EVENT_KINDS.includes(r.kind as string)) {
    return fail(`Load plan event ${i + 1} has an unknown kind`);
  }
  return {
    id: r.id as string,
    exerciseId: r.exerciseId as string,
    // Null for an offer dismissal
    planId: str(r.planId),
    date: r.date as string,
    kind: r.kind as string,
    loadKg: num(r.loadKg),
    offer: str(r.offer),
  };
};

const parseFoodLog = (value: unknown, i: number): SelectFoodLog => {
  const r = requireFields("Food log", value, i, {
    id: "string",
    at: "date",
    meal: "string",
    description: "string",
    kcal: "number",
    protein: "number",
    carbs: "number",
    fat: "number",
    source: "string",
  });
  if (!(MEALS as readonly string[]).includes(r.meal as string))
    return fail(`Food log ${i + 1} has an unknown meal`);
  if (!(FOOD_SOURCES as readonly string[]).includes(r.source as string))
    return fail(`Food log ${i + 1} has an unknown source`);
  return {
    id: r.id as string,
    at: r.at as string,
    meal: r.meal as string,
    description: r.description as string,
    kcal: r.kcal as number,
    protein: r.protein as number,
    carbs: r.carbs as number,
    fat: r.fat as number,
    source: r.source as string,
  };
};

const parseWaterLog = (value: unknown, i: number): SelectWaterLog => {
  const r = requireFields("Water log", value, i, { id: "string", at: "date", ml: "number" });
  return {
    id: r.id as string,
    at: r.at as string,
    ml: r.ml as number,
    source: str(r.source) ?? "app",
  };
};

const listOf = <T>(
  data: Record<string, unknown>,
  key: string,
  parse: (value: unknown, index: number) => T
): T[] => {
  const list = data[key];
  if (!Array.isArray(list)) return fail(`The backup is missing ${key}`);
  return list.map(parse);
};

/** Parses and validates a backup file's text. Throws BackupError when it isn't a usable backup. */
export const parseBackup = (text: string): Backup => {
  let data: unknown;

  try {
    data = JSON.parse(text);
  } catch {
    return fail("The file isn't valid JSON");
  }

  if (!isRecord(data) || data.app !== BACKUP_APP) return fail("The file isn't an Impulse backup");
  if (
    data.version !== 1 &&
    data.version !== 2 &&
    data.version !== 3 &&
    data.version !== 4 &&
    data.version !== 5 &&
    data.version !== 6 &&
    data.version !== 7 &&
    data.version !== 8 &&
    data.version !== 9 &&
    data.version !== 10 &&
    data.version !== 11 &&
    data.version !== 12 &&
    data.version !== 13 &&
    data.version !== 14
  ) {
    return fail(`Unsupported backup version ${data.version}`);
  }
  if (!Array.isArray(data.events) || !Array.isArray(data.presets)) {
    return fail("The backup is missing events or presets");
  }

  const workoutData: WorkoutData =
    data.version === 1
      ? emptyWorkoutData()
      : {
          equipment: listOf(data, "equipment", parseEquipment),
          exercises: listOf(data, "exercises", parseExercise),
          templateItems: listOf(data, "templateItems", parseTemplateItem),
          workouts: listOf(data, "workouts", parseWorkout),
          workoutExercises: listOf(data, "workoutExercises", parseWorkoutExercise),
          workoutSets: listOf(data, "workoutSets", parseWorkoutSet),
          workoutSetSegments: listOf(data, "workoutSetSegments", parseSegment),
          // Absent before version 3
          pain: data.version >= 3 ? listOf(data, "pain", parsePain) : [],
          // Absent before version 4
          goals: data.version >= 4 ? listOf(data, "goals", parseGoal) : [],
          // Absent before version 5
          guardrailActions:
            data.version >= 5 ? listOf(data, "guardrailActions", parseGuardrailAction) : [],
          // Absent before version 6
          bodyLogs: data.version >= 6 ? listOf(data, "bodyLogs", parseBodyLog) : [],
          // Absent before version 9
          weighIns: data.version >= 9 ? listOf(data, "weighIns", parseWeighIn) : [],
          measurementSessions:
            data.version >= 9 ? listOf(data, "measurementSessions", parseMeasurementSession) : [],
          measurements: data.version >= 9 ? listOf(data, "measurements", parseMeasurement) : [],
          // Absent before version 10
          exerciseGroups:
            data.version >= 10 ? listOf(data, "exerciseGroups", parseExerciseGroup) : [],
          exerciseGroupItems:
            data.version >= 10 ? listOf(data, "exerciseGroupItems", parseExerciseGroupItem) : [],
          // Absent before version 12
          loadPlans: data.version >= 12 ? listOf(data, "loadPlans", parseLoadPlan) : [],
          loadPlanEvents:
            data.version >= 12 ? listOf(data, "loadPlanEvents", parseLoadPlanEvent) : [],
          // Absent before version 13
          foodLogs: data.version >= 13 ? listOf(data, "foodLogs", parseFoodLog) : [],
          // Absent before version 14
          waterLogs: data.version >= 14 ? listOf(data, "waterLogs", parseWaterLog) : [],
        };

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    sourceVersion: data.version,
    exportedAt: typeof data.exportedAt === "string" ? data.exportedAt : "",
    events: data.events.map(parseEvent),
    presets: data.presets.map(parsePreset),
    ...workoutData,
  };
};
