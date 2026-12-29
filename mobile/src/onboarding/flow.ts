import type { Gear, Level, Place, PlaceKind } from "../settings/profile";
import { inGoalOrder, type GoalSetting, type NamedGoal } from "../workout/progress/patternModes";

/** The first-launch screens in order; "done" closes the flow onto the Calendar */
export const STEPS = ["welcome", "level", "place", "goal", "notify", "done"] as const;
export type Step = (typeof STEPS)[number];
/** The question screens, one progress dot and a Skip each */
export const QUESTIONS: Step[] = ["level", "place", "goal", "notify"];

/** The goal screen's picks: Balanced, or the Progress tab's named goals (Custom isn't offered) */
export type GoalPick = "balanced" | NamedGoal;

export type Flow = {
  step: Step;
  level: Level | null;
  place: PlaceKind | null;
  gear: Gear[];
  goals: GoalPick[];
};
export const START: Flow = { step: "welcome", level: null, place: null, gear: [], goals: [] };

/** What a tap saves at once, so answers given before the app is killed stay */
export type Save =
  | { kind: "level"; level: Level }
  | { kind: "place"; place: Place }
  | { kind: "goal"; goal: GoalSetting };

export type FlowAction =
  /** Get started, Skip, Not now, and after Allow */
  | { type: "next" }
  /** Android back */
  | { type: "back" }
  | { type: "level"; level: Level }
  | { type: "place"; place: PlaceKind }
  | { type: "gear"; gear: Gear[] }
  | { type: "placeNext" }
  | { type: "goal"; goal: GoalPick }
  | { type: "goalNext" };

const after = (s: Step): Step => STEPS[Math.min(STEPS.indexOf(s) + 1, STEPS.length - 1)];
const before = (s: Step): Step => STEPS[Math.max(STEPS.indexOf(s) - 1, 0)];

const named = (picked: GoalPick[]) => picked.filter((g): g is NamedGoal => g !== "balanced");

/** Picking Balanced clears the other goals, and picking another goal clears Balanced. */
export const toggleGoalPick = (picked: GoalPick[], id: GoalPick): GoalPick[] => {
  if (id === "balanced") return picked.includes("balanced") ? [] : ["balanced"];
  const goals = named(picked);
  return inGoalOrder(goals.includes(id) ? goals.filter(g => g !== id) : [...goals, id]);
};

/** The flow after a tap, and what to save. Skip saves nothing, so its answer stays unset. */
export const advance = (f: Flow, a: FlowAction): { flow: Flow; save: Save | null } => {
  switch (a.type) {
    case "next":
      return { flow: { ...f, step: after(f.step) }, save: null };
    case "back":
      return { flow: { ...f, step: before(f.step) }, save: null };
    case "level":
      return {
        flow: { ...f, level: a.level, step: after(f.step) },
        save: { kind: "level", level: a.level },
      };
    case "place":
      // The gym needs no list of gear, so it moves on at once
      if (a.place === "gym")
        return {
          flow: { ...f, place: "gym", gear: [], step: after(f.step) },
          save: { kind: "place", place: { place: "gym", gear: [] } },
        };
      return { flow: { ...f, place: a.place }, save: null };
    case "gear":
      return { flow: { ...f, gear: a.gear }, save: null };
    case "placeNext":
      if (!f.place) return { flow: f, save: null };
      return {
        flow: { ...f, step: after(f.step) },
        save: { kind: "place", place: { place: f.place, gear: f.place === "gym" ? [] : f.gear } },
      };
    case "goal":
      return { flow: { ...f, goals: toggleGoalPick(f.goals, a.goal) }, save: null };
    case "goalNext":
      if (!f.goals.length) return { flow: f, save: null };
      return {
        flow: { ...f, step: after(f.step) },
        save: { kind: "goal", goal: { goals: inGoalOrder(named(f.goals)) } },
      };
  }
};
