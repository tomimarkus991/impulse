import { subDays } from "date-fns";
import type { ExerciseKind, Pattern } from "../db/types";
import type { LibraryInfo } from "../db/seed/library";
import type { Gear } from "../settings/profile";
import { ymd } from "./guardrails/history";
import { regionOf, regionSpot, regionsOf } from "./guardrails/regions";
import type { PainRow } from "./guardrails/types";
import { AREA_LABEL, MUSCLE_LABEL } from "./labels";
import { levelDistance, type Level } from "./levelRank";
import type { ProgressSet } from "./progress/types";
import { timeRange } from "./formatTarget";

/**
 * The workout generator (roadmap 41): a length and the groups to train in, a workout from the
 * library and the user's history out. It leaves out what loads a painful spot, says what it left
 * out, and can put any of them back. Rules only, no AI.
 */

export const GROUPS = ["core", "legs", "push", "pull", "arms", "mobility"] as const;
export type Group = (typeof GROUPS)[number];
/** What the TRAIN chips pick: the groups, or Full body */
export type TrainChoice = Group | "full";

export const GROUP_LABEL: Record<Group, string> = {
  core: "Core",
  legs: "Legs",
  push: "Push",
  pull: "Pull",
  arms: "Arms",
  mobility: "Mobility",
};
export const TRAIN_LABEL: Record<TrainChoice, string> = { ...GROUP_LABEL, full: "Full body" };

/** Full body's groups, in training order */
export const FULL_BODY: Group[] = ["legs", "push", "pull", "core"];

/**
 * Each group's patterns. Straight arm (levers, planche) is left out of Pull: skills to build on
 * purpose, not to be handed out at random.
 */
const GROUP_PATTERNS: Record<Group, Pattern[]> = {
  core: ["core"],
  legs: ["legs"],
  push: ["vertical_push", "horizontal_push"],
  pull: ["vertical_pull", "horizontal_pull"],
  arms: ["arms"],
  mobility: ["mobility"],
};
const GROUP_OF = new Map<string, Group>(
  GROUPS.flatMap(g => GROUP_PATTERNS[g].map(p => [p, g] as const))
);
/** The rows' order in the workout: big legs and upper body first, core and mobility last */
const TRAINING_ORDER: Group[] = ["legs", "push", "pull", "arms", "core", "mobility"];

export const LENGTHS = [20, 30, 45, 60] as const;
/** How many exercises fit each length, fewest and most. A first guess: change freely */
const COUNTS: Record<number, [number, number]> = { 20: [3, 3], 30: [4, 4], 45: [5, 5], 60: [6, 7] };

/** Rest between sets in a made workout: 90 s keeps 5 exercises inside 45 min */
export const REST_SEC = 90;
/** Setting up and walking to the next exercise */
const CHANGE_SEC = 60;
/** A rep takes about 3 s */
const REP_SEC = 3;
/** Pain this recent asks to go easy; a body log still there counts whatever its date */
export const ACTIVE_PAIN_DAYS = 7;
/** Done this recently, an exercise goes to the back so the workout rotates */
const ROTATE_DAYS = 2;
/** A group with this share of its exercises ruled out is struck from the TRAIN chips */
const RULED_OUT_SHARE = 0.8;
/** The "Left out" box names at most this many */
const LEFT_OUT_MAX = 4;
/** How many candidates a group keeps for ↻ */
const POOL_MAX = 30;

const DEFAULT_REPS = { targetMin: 8, targetMax: 10 };
const DEFAULT_SECONDS = { targetMin: 30, targetMax: 30 };
const DEFAULT_SETS = 3;

/** An exercise as the generator sees it: the row's columns with its areas and muscles parsed */
export type GenExercise = {
  id: string;
  name: string;
  pattern: string;
  kind: ExerciseKind;
  loadStyle: string;
  image?: string | null;
  areas: string[];
  muscles: { primary: string[]; secondary: string[] };
  /** As the library lists it ("body only", "dumbbell"), or the user's own */
  equipment: string | null;
  level: LibraryInfo["level"];
  /** The library's priority, 1 first; null for the rest */
  priority: number | null;
  /** From the library; the user's own count only once done */
  library: boolean;
  /** Its place in the library, for ties; the input's order when absent */
  order?: number;
  warmup?: boolean;
  archived?: boolean;
};

/** A painful spot to go easy on, named by its region's latest muscle or joint */
export type ActiveSpot = Pick<PainRow, "kind" | "part" | "side"> & { score: number };

export type GenInput = {
  minutes: number;
  groups: TrainChoice[];
  exercises: GenExercise[];
  /** Working sets of finished workouts (loadProgressSets) */
  sets: ProgressSet[];
  spots: ActiveSpot[];
  /** The "Go easy on…" switch */
  goEasy: boolean;
  now: Date;
  level?: Level | null;
  /** The gear a home user owns; null or absent when they train at a gym or it's unknown */
  gear?: Gear[] | null;
};

export type GenRow = {
  id: string;
  name: string;
  pattern: string;
  image?: string | null;
  group: Group;
  kind: ExerciseKind;
  sets: number;
  targetMin: number | null;
  targetMax: number | null;
  restSec: number;
  /** Sets and targets copied from the last time it was done */
  fromHistory: boolean;
};

export type LeftOut = { row: GenRow; spot: ActiveSpot };

export type Generated = {
  minutes: number;
  groups: TrainChoice[];
  rows: GenRow[];
  /** The best exercises the injury rule took out, for "Left out for your …" */
  leftOut: LeftOut[];
  /** Each group's allowed candidates, best first, for ↻ */
  pools: Partial<Record<Group, GenRow[]>>;
  /** The grip rule took something out: the subtitle says "no grip" */
  grip: boolean;
  /** The spots that took something out, for the subtitle and the box's title */
  spared: ActiveSpot[];
};

// ---- Pain ----

const isFelt = (r: PainRow) => (r.reason == null || r.reason === "pain") && r.score > 0;

/**
 * The spots to go easy on: pain (not protect, off or massage) scored over 0 in the last 7 days,
 * or a body log still there. One per region (regions.ts), at its highest score, worst first.
 */
export const activeSpots = (rows: PainRow[], now: Date): ActiveSpot[] => {
  const today = ymd(now);
  const from = ymd(subDays(now, ACTIVE_PAIN_DAYS - 1));
  const live = rows.filter(
    r => isFelt(r) && !r.gone && r.date <= today && (r.ongoing || r.date >= from)
  );
  const byRegion = new Map<string, PainRow[]>();
  for (const r of [...live].sort((a, b) => a.date.localeCompare(b.date)))
    byRegion.set(regionOf(r), [...(byRegion.get(regionOf(r)) ?? []), r]);
  return [...byRegion.values()]
    .map(list => ({ ...regionSpot(list), score: Math.max(...list.map(r => r.score)) }))
    .sort((a, b) => b.score - a.score);
};

/**
 * Spots where the hand holds on: pain here also rules out grip work (isGripHeavy).
 * Any finger counts; a user who disagrees turns the pain box off.
 */
const GRIP_SPOTS = new Set(["joint:fingers", "joint:wrist"]);
export const isGripSpot = (s: Pick<ActiveSpot, "kind" | "part">) =>
  GRIP_SPOTS.has(`${s.kind}:${s.part}`);

/** Held in the hands for the whole set */
const HAND_HELD = new Set(["barbell", "dumbbell", "kettlebells", "e-z curl bar", "cable"]);
const GRIP_NAME = /\b(hang|hanging|carry|farmer'?s?|lever|muscle[- ]up|deadlifts?)\b/i;

/**
 * Grip-heavy: the hands hold the body or a load for the whole set. From the library's own data:
 * - a pull (vertical or horizontal): hanging from a bar or rings, or holding a row's handle
 * - the fingers among its stressed areas: hangs, carries, wrist curls, plate pinches
 * - a weight held in the hands (barbell, dumbbell, kettlebell, EZ bar, cable handle), but not a
 *   barbell leg exercise: squats and hip thrusts rest the bar on the back or hips
 * - a hang, carry, lever, muscle-up or deadlift by name: the library lists most of these as
 *   "body only" or legs, so the name is the one place that says the hands hold on
 * Dips and push-ups press on an open hand or a fist, so they stay.
 */
export const isGripHeavy = (e: GenExercise) =>
  e.pattern === "vertical_pull" ||
  e.pattern === "horizontal_pull" ||
  e.areas.includes("fingers") ||
  (e.equipment != null &&
    HAND_HELD.has(e.equipment) &&
    !(e.equipment === "barbell" && e.pattern === "legs")) ||
  GRIP_NAME.test(e.name);

/** The first spot the exercise loads (its regions, or grip work for a hand spot), else null */
export const avoidFor = (e: GenExercise, spots: ActiveSpot[]) => {
  if (!spots.length) return null;
  const regions = regionsOf(e);
  return (
    spots.find(s => regions.includes(regionOf(s)) || (isGripSpot(s) && isGripHeavy(e))) ?? null
  );
};

/** "fingers", "knee", "lower back muscles": a spot's part, no side */
export const partName = (s: Pick<ActiveSpot, "kind" | "part">) => {
  const labels: Record<string, string> = s.kind === "muscle" ? MUSCLE_LABEL : AREA_LABEL;
  return (Object.hasOwn(labels, s.part) ? labels[s.part] : s.part).toLowerCase();
};

/** "Right fingers", "Knee" */
export const spotName = (s: ActiveSpot) => {
  const name = s.side ? `${s.side} ${partName(s)}` : partName(s);
  return name[0].toUpperCase() + name.slice(1);
};

const plural = (s: Pick<ActiveSpot, "kind" | "part">) => /s$/.test(partName(s));

/** The box's title: "🩹 Right fingers hurt", "🩹 Knee and left elbow hurt" */
export const spotsTitle = (spots: ActiveSpot[]) => {
  const names = spots.map((s, i) => (i ? spotName(s).toLowerCase() : spotName(s)));
  const joined =
    names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  return `🩹 ${joined} ${spots.length > 1 || plural(spots[0]) ? "hurt" : "hurts"}`;
};

/** The switch: "Go easy on the fingers", "Go easy on the knee and elbow" */
export const goEasyLabel = (spots: ActiveSpot[]) => {
  const names = [...new Set(spots.map(partName))];
  const joined =
    names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  return `Go easy on the ${joined}`;
};

/**
 * The plain line under the title, one sentence per spot: "Grip-heavy exercises are left out:
 * pull-ups, rows, hangs, farmer carries." or "Exercises that load the knee are left out."
 */
export const spotsLine = (spots: ActiveSpot[]) =>
  spots
    .map(s =>
      isGripSpot(s)
        ? `Grip-heavy exercises are left out: pull-ups, rows, hangs, farmer carries${
            s.part === "wrist" ? ", and what loads the wrist" : ""
          }.`
        : `Exercises that load the ${partName(s)} are left out.`
    )
    .join(" ");

// ---- Gear ----

/**
 * The home gear an exercise needs, any one of them; empty when it needs none. Machines and
 * odd kit ("other", an exercise ball) need a gym: they come back as ["gym"], which no home has.
 */
export const needsGear = (e: GenExercise): (Gear | "gym")[] => {
  const eq = e.equipment;
  if (eq === "machine" || eq === "cable" || eq === "other" || eq === "exercise ball")
    return ["gym"];
  if (eq && ["barbell", "dumbbell", "kettlebells", "e-z curl bar", "medicine ball"].includes(eq))
    return ["weights"];
  if (eq === "bands") return ["bands"];
  if (eq === "parallettes") return ["parallettes"];
  if (/\brings?\b/i.test(e.name)) return ["rings"];
  if (/\bdips?\b/i.test(e.name) && e.pattern === "vertical_push")
    return ["dips", "parallettes", "rings"];
  if (
    e.pattern === "vertical_pull" ||
    /\b(hang|hanging|lever|bar|muscle[- ]up)\b/i.test(e.name) ||
    (e.pattern === "horizontal_pull" && /\b(inverted|australian)\b/i.test(e.name))
  )
    return ["bar", "rings"];
  return [];
};

const hasGear = (e: GenExercise, gear: Gear[] | null | undefined) => {
  if (gear == null) return true;
  const need = needsGear(e);
  return !need.length || need.some(g => g !== "gym" && gear.includes(g));
};

// ---- Picking ----

/** The chips' groups: Full body is its own groups */
export const groupsOf = (choices: TrainChoice[]): Group[] =>
  choices.includes("full") ? FULL_BODY : GROUPS.filter(g => choices.includes(g));

/** A TRAIN chip tapped: Full body clears the others, another chip clears Full body */
export const pickGroups = (current: TrainChoice[], tapped: TrainChoice): TrainChoice[] => {
  if (current.includes(tapped)) return current.filter(c => c !== tapped);
  if (tapped === "full") return ["full"];
  return [...current.filter(c => c !== "full"), tapped];
};

/** The best full-segment reps or seconds of a set, else null */
const valueOf = (s: ProgressSet, kind: ExerciseKind) => {
  const values = s.segments
    .filter(g => g.kind === "full")
    .map(g => (kind === "time" ? g.seconds : g.reps))
    .filter((v): v is number => v != null && v > 0);
  return values.length ? Math.max(...values) : null;
};

type History = { last: string; lastSets: ProgressSet[] };

/** Per exercise: its latest workout's start and that workout's sets */
const historyOf = (sets: ProgressSet[]) => {
  const out = new Map<string, History>();
  for (const s of sets) {
    const h = out.get(s.exerciseId);
    if (!h || s.startedAt > h.last) out.set(s.exerciseId, { last: s.startedAt, lastSets: [s] });
    else if (s.workoutId === h.lastSets[0].workoutId) h.lastSets.push(s);
  }
  return out;
};

/** The row for an exercise: sets and targets from last time, else 3 × 8–10 or 3 × 30 s */
const rowOf = (e: GenExercise, group: Group, h: History | undefined): GenRow => {
  const values = (h?.lastSets ?? [])
    .map(s => valueOf(s, e.kind))
    .filter((v): v is number => v != null);
  const fromHistory = values.length > 0;
  const target = fromHistory
    ? { targetMin: Math.min(...values), targetMax: Math.max(...values) }
    : e.kind === "time"
      ? DEFAULT_SECONDS
      : DEFAULT_REPS;
  return {
    id: e.id,
    name: e.name,
    pattern: e.pattern,
    image: e.image ?? null,
    group,
    kind: e.kind,
    sets: fromHistory ? Math.min(5, Math.max(2, h!.lastSets.length)) : DEFAULT_SETS,
    ...target,
    restSec: REST_SEC,
    fromHistory,
  };
};

/** About how long a row takes: its sets of work and rest, and the change to the next */
export const rowSeconds = (r: Pick<GenRow, "kind" | "sets" | "targetMin" | "targetMax">) => {
  const mid = ((r.targetMin ?? 0) + (r.targetMax ?? r.targetMin ?? 0)) / 2;
  const work = r.kind === "time" ? mid : mid * REP_SEC;
  return r.sets * (work + REST_SEC) + CHANGE_SEC;
};

/** How many exercises of about `eachSec` fit in `minutes`, inside the length's fewest and most */
export const exerciseCount = (minutes: number, eachSec: number) => {
  const [min, max] = countRange(minutes);
  let n = max;
  while (n > min && n * eachSec > minutes * 60) n--;
  return n;
};

/** The most exercises a made workout gets, however long: past it, a long list gets tiring */
const MOST_EXERCISES = 10;

const countRange = (minutes: number): [number, number] => {
  // Past an hour, about one exercise per 9–10 minutes
  if (minutes > 64) {
    const most = (per: number) => Math.min(MOST_EXERCISES, Math.round(minutes / per));
    return [most(10), most(9)];
  }
  const known = LENGTHS.reduce((a, b) => (Math.abs(b - minutes) < Math.abs(a - minutes) ? b : a));
  return COUNTS[known];
};

/** The shortest and longest length the user can type */
export const TYPED_MIN = 10;
export const TYPED_MAX = 180;

/** A typed length in minutes, kept between 10 and 180; null while nothing usable is typed */
export const typedMinutes = (text: string): number | null => {
  const n = parseInt(text, 10);
  return Number.isFinite(n) ? Math.min(TYPED_MAX, Math.max(TYPED_MIN, n)) : null;
};

type Candidate = { e: GenExercise; group: Group; spot: ActiveSpot | null; row: GenRow };

/**
 * Every candidate of the groups, best first: used before, most recent first (but not in the last
 * 2 days: those go last, so the workout rotates), then nearest the user's level, then the
 * library's priority and order. Then spread over the group's patterns, one of each in turn.
 */
const candidates = (input: GenInput, groups: Group[]): Candidate[] => {
  const history = historyOf(input.sets);
  const rotateFrom = input.now.getTime() - ROTATE_DAYS * 86_400_000;
  const index = new Map(input.exercises.map((e, i) => [e.id, i]));
  const recent = (e: GenExercise) => {
    const h = history.get(e.id);
    return h != null && Date.parse(h.last) >= rotateFrom ? 1 : 0;
  };
  const last = (e: GenExercise) => history.get(e.id)?.last ?? "";
  const order = (e: GenExercise) => e.order ?? index.get(e.id)!;
  const list = input.exercises
    .filter(e => {
      const group = GROUP_OF.get(e.pattern);
      return (
        group &&
        groups.includes(group) &&
        !e.archived &&
        !e.warmup &&
        (e.kind === "reps" || e.kind === "time") &&
        (e.library || history.has(e.id)) &&
        hasGear(e, input.gear)
      );
    })
    .sort(
      (a, b) =>
        recent(a) - recent(b) ||
        last(b).localeCompare(last(a)) ||
        levelDistance(input.level, a.level, a.loadStyle) -
          levelDistance(input.level, b.level, b.loadStyle) ||
        (a.priority ?? 3) - (b.priority ?? 3) ||
        order(a) - order(b)
    );
  // One of each pattern in turn, so Push isn't three vertical pushes
  const byGroup = new Map<Group, Map<string, GenExercise[]>>();
  for (const e of list) {
    const group = GROUP_OF.get(e.pattern)!;
    const patterns = byGroup.get(group) ?? new Map<string, GenExercise[]>();
    patterns.set(e.pattern, [...(patterns.get(e.pattern) ?? []), e]);
    byGroup.set(group, patterns);
  }
  const out: Candidate[] = [];
  for (const [group, patterns] of byGroup) {
    const queues = [...patterns.values()];
    for (let i = 0; queues.some(q => i < q.length); i++)
      for (const q of queues)
        if (i < q.length)
          out.push({
            e: q[i],
            group,
            spot: avoidFor(q[i], input.spots),
            row: rowOf(q[i], group, history.get(q[i].id)),
          });
  }
  return out;
};

/** Each group's share of candidates: a group picked first takes the odd one */
const spread = (n: number, groups: Group[], pools: Map<Group, Candidate[]>) => {
  const slots = new Map<Group, number>();
  let left = n;
  for (let more = true; left > 0 && more;) {
    more = false;
    for (const g of groups) {
      if (left <= 0) break;
      if ((slots.get(g) ?? 0) >= (pools.get(g)?.length ?? 0)) continue;
      slots.set(g, (slots.get(g) ?? 0) + 1);
      left--;
      more = true;
    }
  }
  return slots;
};

const pick = (groups: Group[], pools: Map<Group, Candidate[]>, minutes: number) => {
  const [min, max] = countRange(minutes);
  for (let n = max; ; n--) {
    const slots = spread(n, groups, pools);
    const picked = TRAINING_ORDER.flatMap(g => (pools.get(g) ?? []).slice(0, slots.get(g) ?? 0));
    const total = picked.reduce((s, c) => s + rowSeconds(c.row), 0);
    if (n <= min || total <= minutes * 60) return picked;
  }
};

const byGroup = (list: Candidate[]) => {
  const pools = new Map<Group, Candidate[]>();
  for (const c of list) pools.set(c.group, [...(pools.get(c.group) ?? []), c]);
  return pools;
};

/**
 * The groups struck from the TRAIN chips while the switch is on: 80% or more of their
 * candidates load a painful spot. With why: "Grip-heavy, left out for your fingers".
 */
export const ruledOutGroups = (input: Omit<GenInput, "groups" | "minutes">) => {
  const out = new Map<Group, string>();
  if (!input.goEasy || !input.spots.length) return out;
  const all = byGroup(candidates({ ...input, groups: [], minutes: 0 }, [...GROUPS]));
  for (const g of GROUPS) {
    const list = all.get(g) ?? [];
    const avoided = list.filter(c => c.spot);
    if (!list.length || avoided.length / list.length < RULED_OUT_SHARE) continue;
    // Named for the spot that rules out the most
    const counts = new Map<ActiveSpot, number>();
    for (const c of avoided) counts.set(c.spot!, (counts.get(c.spot!) ?? 0) + 1);
    const spot = [...counts].sort((a, b) => b[1] - a[1])[0][0];
    const grip = isGripSpot(spot) && avoided.every(c => isGripHeavy(c.e));
    out.set(
      g,
      grip
        ? `Grip-heavy, left out for your ${partName(spot)}`
        : `Mostly left out for your ${partName(spot)}`
    );
  }
  return out;
};

/**
 * The workout: as many exercises as the length holds (3 for 20 min to 6–7 for an hour, counting
 * each one's sets of work and rest), spread evenly over the groups picked. With the switch on,
 * exercises that load a painful spot are left out, and the best of those are listed so any can
 * be added back. A group the pain rules out (ruledOutGroups) gives its place to the others.
 */
export const generateWorkout = (input: GenInput): Generated => {
  const groups = groupsOf(input.groups);
  const all = candidates(input, groups);
  const easy = input.goEasy && input.spots.length > 0;
  const allowed = easy ? all.filter(c => !c.spot) : all;
  const ruled = easy ? ruledOutGroups(input) : new Map<Group, string>();
  const pools = byGroup(allowed);
  const picked = pick(
    groups.filter(g => !ruled.has(g)),
    pools,
    input.minutes
  );

  // What the workout would have had without the switch, first, then the rest of the best
  let leftOut: LeftOut[] = [];
  if (easy) {
    const without = pick(groups, byGroup(all), input.minutes);
    const avoided = [...without, ...all].filter(c => c.spot);
    leftOut = [...new Map(avoided.map(c => [c.e.id, c])).values()]
      .slice(0, LEFT_OUT_MAX)
      .map(c => ({ row: c.row, spot: c.spot! }));
  }
  const took = easy ? all.filter(c => c.spot) : [];
  const spared = input.spots.filter(s => took.some(c => c.spot === s));
  return {
    minutes: input.minutes,
    groups: input.groups,
    rows: picked.map(c => c.row),
    leftOut,
    pools: Object.fromEntries(
      [...pools].map(([g, list]) => [g, list.slice(0, POOL_MAX).map(c => c.row)])
    ),
    grip: took.some(c => c.spot && isGripSpot(c.spot) && isGripHeavy(c.e)),
    spared,
  };
};

/** ↻: the row's next candidate of its group not in the workout, wrapping round; as is when none */
export const swapRow = (w: Generated, index: number): Generated => {
  const row = w.rows[index];
  const pool = w.pools[row.group] ?? [];
  const inUse = new Set(w.rows.map(r => r.id));
  const at = pool.findIndex(r => r.id === row.id);
  for (let i = 1; i <= pool.length; i++) {
    const next = pool[(at + i + pool.length) % pool.length];
    if (inUse.has(next.id)) continue;
    return { ...w, rows: w.rows.map((r, j) => (j === index ? next : r)) };
  }
  return w;
};

/** "Add anyway": the left-out exercise goes to the end and off the list */
export const addLeftOut = (w: Generated, id: string): Generated => {
  const item = w.leftOut.find(l => l.row.id === id);
  if (!item || w.rows.some(r => r.id === id)) return w;
  return { ...w, rows: [...w.rows, item.row], leftOut: w.leftOut.filter(l => l !== item) };
};

// ---- Text ----

const joinAnd = (words: string[]) =>
  words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0];

/** "Core, legs and push · 45 min", "Full body · 30 min" */
export const workoutTitle = (choices: TrainChoice[], minutes: number) => {
  const names = choices.includes("full")
    ? ["Full body"]
    : groupsOf(choices).map((g, i) => (i ? GROUP_LABEL[g].toLowerCase() : GROUP_LABEL[g]));
  return `${joinAnd(names)} · ${minutes} min`;
};

/** A preset's name for the workout, without the length: "Core, legs and push" */
export const presetTitle = (choices: TrainChoice[]) =>
  workoutTitle(choices, 0).replace(/ · 0 min$/, "");

/** "5 exercises · no grip": the tag only when the injury rule took something out */
export const workoutSubtitle = (w: Generated) => {
  const count = `${w.rows.length} ${w.rows.length === 1 ? "exercise" : "exercises"}`;
  const other = w.spared.filter(s => !(w.grip && isGripSpot(s)));
  const tags = [
    ...(w.grip ? ["no grip"] : []),
    ...(other.length ? [`easy on the ${joinAnd([...new Set(other.map(partName))])}`] : []),
  ];
  return [count, ...tags].join(" · ");
};

/** "Legs · 3 × 8–10", "Core · 3 × 30 s" */
export const rowLine = (r: GenRow) => {
  const target =
    r.targetMin == null
      ? ""
      : r.kind === "time"
        ? timeRange(r.targetMin, r.targetMax)
        : r.targetMax != null && r.targetMax !== r.targetMin
          ? `${r.targetMin}–${r.targetMax}`
          : `${r.targetMin}`;
  return `${GROUP_LABEL[r.group]} · ${r.sets}${target ? ` × ${target}` : " sets"}`;
};

/** "Left out for your fingers" */
export const leftOutTitle = (w: Generated) =>
  `Left out for your ${joinAnd([...new Set(w.leftOut.map(l => partName(l.spot)))])}`;
