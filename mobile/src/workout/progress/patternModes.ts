import { PATTERNS, type Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";

/** A suggested range of working sets a week; no max means "at least". */
export type WeekTarget = { min: number; max: number | null };

/**
 * Suggested working sets a week per pattern for a calisthenics routine. A first guess, not from
 * research: change freely. Patterns without one (arms, cardio) get no band and no advice.
 */
export const WEEK_TARGET: Record<Pattern, WeekTarget | null> = {
  vertical_pull: { min: 6, max: 10 },
  horizontal_pull: { min: 6, max: 10 },
  vertical_push: { min: 6, max: 10 },
  horizontal_push: { min: 6, max: 10 },
  straight_arm: { min: 3, max: 6 },
  arms: null,
  legs: { min: 8, max: 15 },
  core: { min: 4, max: 8 },
  wrist_forearm: { min: 2, max: 6 },
  mobility: { min: 3, max: null },
  cardio: null,
};

export type Mode = "focus" | "normal" | "maintain";
export const MODES: Mode[] = ["focus", "normal", "maintain"];

export type GoalId =
  | "balanced"
  | "hspu"
  | "front_lever"
  | "pull_up"
  | "legs"
  | "glutes"
  | "custom";
/**
 * A goal that can be picked along with others; Full body (stored as `balanced`) is picking none,
 * and Custom is its own.
 */
export type NamedGoal = Exclude<GoalId, "balanced" | "custom">;

/**
 * The saved goal: the picked goals, none for Balanced. On custom, `modes` sets each pattern and
 * `from` holds the goals the mix began as.
 */
export type GoalSetting = {
  goals: NamedGoal[];
  custom?: boolean;
  modes?: Partial<Record<Pattern, Mode>>;
  from?: NamedGoal[];
};

/** The goals to pick from. Every pattern a goal doesn't name stays normal. */
export const GOALS: { id: GoalId; label: string; focus: Pattern[]; maintain: Pattern[] }[] = [
  { id: "balanced", label: "Full body", focus: [], maintain: [] },
  {
    id: "hspu",
    label: "Handstand push-up",
    focus: ["vertical_push"],
    maintain: ["horizontal_push"],
  },
  {
    id: "front_lever",
    label: "Front lever",
    focus: ["straight_arm", "horizontal_pull", "core"],
    maintain: [],
  },
  { id: "pull_up", label: "Pull-up strength", focus: ["vertical_pull"], maintain: ["legs"] },
  {
    id: "legs",
    label: "Legs / running",
    focus: ["legs"],
    maintain: ["vertical_push", "horizontal_push"],
  },
  {
    id: "glutes",
    label: "Glutes",
    focus: ["legs"],
    maintain: ["vertical_push", "horizontal_push", "vertical_pull", "horizontal_pull"],
  },
  { id: "custom", label: "Custom", focus: [], maintain: [] },
];

// A first guess, not from research: half as much again as normal, for the patterns a goal needs
const FOCUS_FACTOR = 1.5;

/**
 * The weekly range for a pattern in a mode. Maintain is about a third of normal, at least 2 sets:
 * - Bickel 2011: young adults kept their strength and size for 32 weeks on a third of the volume.
 * - Spiering 2021: one session and one set per exercise a week holds strength, if the sets stay hard.
 */
export const modeRange = (t: WeekTarget, mode: Mode): WeekTarget => {
  if (mode === "focus") {
    return {
      min: Math.ceil(t.min * FOCUS_FACTOR),
      max: t.max == null ? null : Math.ceil(t.max * FOCUS_FACTOR),
    };
  }
  if (mode === "maintain") {
    const min = Math.max(2, Math.ceil(t.min / 3));
    return { min, max: t.max == null ? null : Math.max(min + 1, Math.ceil(t.max / 3)) };
  }
  return t;
};

// Arms and cardio have no range, so they never get a mode
const RANGED = PATTERNS.filter(p => WEEK_TARGET[p] != null);

const goalOf = (id: GoalId) => GOALS.find(g => g.id === id) ?? GOALS[0];

export const isNamedGoal = (v: unknown): v is NamedGoal =>
  v !== "balanced" && v !== "custom" && GOALS.some(g => g.id === v);

/** The goals in GOALS order, each once, so labels read the same however they were picked. */
export const inGoalOrder = (ids: NamedGoal[]): NamedGoal[] =>
  GOALS.flatMap(g => (ids.includes(g.id as NamedGoal) ? [g.id as NamedGoal] : []));

const modeIn = (id: NamedGoal, p: Pattern): Mode => {
  const g = goalOf(id);
  return g.focus.includes(p) ? "focus" : g.maintain.includes(p) ? "maintain" : "normal";
};

// Strongest first: a goal that needs a pattern beats one that only keeps it ticking over
const STRENGTH: Record<Mode, number> = { focus: 2, normal: 1, maintain: 0 };

/**
 * A pattern's mode under the picked goals: the strongest any of them gives it, so with Handstand
 * push-up and Legs / running, vertical push is focus even though Legs only maintains it.
 */
const mergedMode = (goals: NamedGoal[], p: Pattern): Mode =>
  goals.length
    ? goals.map(id => modeIn(id, p)).reduce((a, b) => (STRENGTH[b] > STRENGTH[a] ? b : a))
    : "normal";

/** Every pattern with a range mapped to its mode under the setting; normal unless named. */
export const modesOf = (s: GoalSetting): Partial<Record<Pattern, Mode>> => {
  const modeOf = (p: Pattern): Mode =>
    s.custom ? (s.modes?.[p] ?? "normal") : mergedMode(s.goals, p);
  return Object.fromEntries(RANGED.map(p => [p, modeOf(p)]));
};

// Custom starts from the merged modes of the picks, so the mix doesn't jump back to all normal
const toCustom = (s: GoalSetting): GoalSetting =>
  s.goals.length
    ? { goals: [], custom: true, from: s.goals, modes: modesOf(s) }
    : { goals: [], custom: true, modes: modesOf(s) };

/**
 * The setting with one pattern's mode changed. Picked goals become custom, starting from their
 * modes, and remember the picks in `from` so the header can say where the mix came from.
 */
export const withMode = (s: GoalSetting, pattern: Pattern, mode: Mode): GoalSetting => {
  const c = s.custom ? s : toCustom(s);
  return { ...c, modes: { ...c.modes, [pattern]: mode } };
};

/**
 * The setting after tapping a row of the goal sheet. Balanced clears the picks and a named goal
 * toggles; from Custom, either starts the picks afresh. Custom copies the picks' modes.
 */
export const toggleGoal = (s: GoalSetting, id: GoalId): GoalSetting => {
  if (id === "custom") return s.custom ? s : toCustom(s);
  if (id === "balanced") return { goals: [] };
  if (s.custom) return { goals: [id] };
  return {
    goals: s.goals.includes(id) ? s.goals.filter(g => g !== id) : inGoalOrder([...s.goals, id]),
  };
};

/** Whether the goal sheet checks a row: the picks, Balanced with none, or Custom alone. */
export const isPicked = (s: GoalSetting, id: GoalId) =>
  id === "custom"
    ? !!s.custom
    : !s.custom && (id === "balanced" ? !s.goals.length : s.goals.includes(id));

const labels = (ids: NamedGoal[], join: string) => ids.map(id => goalOf(id).label).join(join);

export const goalLabel = (s: GoalSetting) => {
  if (!s.custom) return s.goals.length ? labels(s.goals, " + ") : goalOf("balanced").label;
  // The goals a mix began as stop being true once a switch moves, so name what it focuses on
  const focus = RANGED.filter(p => s.modes?.[p] === "focus");
  return focus.length ? `Focus: ${focus.map(p => PATTERN_LABEL[p]).join(", ")}` : "Custom";
};

/**
 * The goals as a suggestion card's why line names them: the picks that gave the pattern its mode.
 * A custom mix has no name of its own.
 */
export const goalForWhy = (s: GoalSetting, pattern: Pattern) => {
  if (s.custom) return "your goal";
  const mode = mergedMode(s.goals, pattern);
  return labels(
    s.goals.filter(id => modeIn(id, pattern) === mode),
    " and "
  );
};

/** Why each pattern with a range is worth training, shown under a suggestion card. */
export const WHY_IT_MATTERS: Partial<Record<Pattern, string>> = {
  vertical_pull:
    "Pull-ups and chin-ups build the back and biceps, and balance all the pressing you do overhead.",
  horizontal_pull:
    "Rows pull the shoulder blades back. They balance pushing and help keep the shoulders healthy.",
  vertical_push:
    "Overhead pressing builds the shoulders and triceps that handstands and handstand push-ups stand on.",
  horizontal_push:
    "Push-ups and dips keep the chest and the front of the shoulder strong, and build the lockout that pressing uses.",
  straight_arm: "Straight-arm work trains the lats and toughens the elbows for levers and planche.",
  legs: "Legs are your biggest muscles. Training them keeps you strong for running, jumping and everyday life.",
  core: "A strong trunk holds the hollow and arch lines that every skill depends on.",
  wrist_forearm:
    "Strong wrists and forearms take the load of handstands and hanging, and hold up better.",
  mobility: "Mobility work keeps the range your skills need and helps joints feel good.",
};

// Spiering 2021 names intensity as what keeps strength, not going to failure
export const MAINTAIN_LINE =
  "A few sets a week hold your strength, as long as they stay hard: the same level and effort as when you built it.";
