import { describe, expect, it } from "@jest/globals";
import type { Pattern } from "../../../db/types";
import {
  MAINTAIN_LINE,
  WEEK_TARGET,
  WHY_IT_MATTERS,
  goalForWhy,
  goalLabel,
  isPicked,
  modeRange,
  modesOf,
  toggleGoal,
  withMode,
  type GoalSetting,
  type Mode,
} from "../patternModes";

const range = (p: Pattern, mode: Mode) => {
  const t = WEEK_TARGET[p];
  if (!t) throw new Error(`${p} has no range`);
  const r = modeRange(t, mode);
  return r.max == null ? `${r.min}+` : `${r.min}–${r.max}`;
};

const RANGED: Pattern[] = [
  "vertical_pull",
  "horizontal_pull",
  "vertical_push",
  "horizontal_push",
  "straight_arm",
  "legs",
  "core",
  "wrist_forearm",
  "mobility",
];

const allNormal = Object.fromEntries(RANGED.map(p => [p, "normal"]));

describe("modeRange", () => {
  // The spec §1 table, cell by cell: normal, maintain, focus
  const TABLE: [Pattern, string, string, string][] = [
    ["vertical_pull", "6–10", "2–4", "9–15"],
    ["horizontal_pull", "6–10", "2–4", "9–15"],
    ["vertical_push", "6–10", "2–4", "9–15"],
    ["horizontal_push", "6–10", "2–4", "9–15"],
    ["straight_arm", "3–6", "2–3", "5–9"],
    ["legs", "8–15", "3–5", "12–23"],
    ["core", "4–8", "2–3", "6–12"],
    ["wrist_forearm", "2–6", "2–3", "3–9"],
    ["mobility", "3+", "2+", "5+"],
  ];

  it.each(TABLE)("%s: %s normal, %s maintain, %s focus", (p, normal, maintain, focus) => {
    expect(range(p, "normal")).toBe(normal);
    expect(range(p, "maintain")).toBe(maintain);
    expect(range(p, "focus")).toBe(focus);
  });

  it("covers every pattern with a range", () => {
    expect(TABLE.map(r => r[0]).sort()).toEqual(RANGED.slice().sort());
  });
});

describe("modesOf", () => {
  it("is all normal on balanced", () => {
    expect(modesOf({ goals: [] })).toEqual(allNormal);
  });

  it.each([
    ["hspu", { vertical_push: "focus", horizontal_push: "maintain" }],
    ["front_lever", { straight_arm: "focus", horizontal_pull: "focus", core: "focus" }],
    ["pull_up", { vertical_pull: "focus", legs: "maintain" }],
    ["legs", { legs: "focus", vertical_push: "maintain", horizontal_push: "maintain" }],
    [
      "glutes",
      {
        legs: "focus",
        vertical_push: "maintain",
        horizontal_push: "maintain",
        vertical_pull: "maintain",
        horizontal_pull: "maintain",
      },
    ],
  ] as const)("sets %s's modes and leaves the rest normal", (goal, changed) => {
    expect(modesOf({ goals: [goal] })).toEqual({ ...allNormal, ...changed });
  });

  it("gives each pattern the strongest mode any picked goal gives it: focus, normal, maintain", () => {
    expect(modesOf({ goals: ["hspu", "legs"] })).toEqual({
      ...allNormal,
      vertical_push: "focus",
      horizontal_push: "maintain",
      legs: "focus",
    });
    // Pull-up keeps legs at maintain, but Legs / running focuses it, and focus wins
    expect(modesOf({ goals: ["pull_up", "legs"] })).toMatchObject({ legs: "focus" });
    // Pull-up keeps legs at maintain, but Front lever leaves it normal, and normal beats maintain
    expect(modesOf({ goals: ["pull_up", "front_lever"] })).toMatchObject({
      legs: "normal",
      vertical_pull: "focus",
      straight_arm: "focus",
    });
  });

  it("ignores stored modes when not custom", () => {
    expect(modesOf({ goals: [], modes: { core: "focus" } })).toEqual(allNormal);
  });

  it("uses the stored modes on custom, normal for anything missing", () => {
    expect(
      modesOf({ goals: [], custom: true, modes: { core: "focus", legs: "maintain" } })
    ).toEqual({
      ...allNormal,
      core: "focus",
      legs: "maintain",
    });
    expect(modesOf({ goals: [], custom: true })).toEqual(allNormal);
  });

  it("never gives arms or cardio a mode", () => {
    const modes = modesOf({
      goals: [],
      custom: true,
      modes: { arms: "focus", cardio: "maintain" },
    });
    expect(modes).not.toHaveProperty("arms");
    expect(modes).not.toHaveProperty("cardio");
  });
});

describe("withMode", () => {
  it("turns the picked goals into custom, copying their merged modes", () => {
    expect(withMode({ goals: ["hspu", "front_lever"] }, "vertical_pull", "focus")).toEqual({
      goals: [],
      custom: true,
      from: ["hspu", "front_lever"],
      // Horizontal push stays normal: Front lever leaves it normal, which beats maintain
      modes: {
        ...allNormal,
        vertical_push: "focus",
        straight_arm: "focus",
        horizontal_pull: "focus",
        core: "focus",
        vertical_pull: "focus",
      },
    });
  });

  it("only edits modes on custom and keeps from", () => {
    expect(
      withMode(
        { goals: [], custom: true, from: ["hspu"], modes: { core: "focus" } },
        "legs",
        "maintain"
      )
    ).toEqual({
      goals: [],
      custom: true,
      from: ["hspu"],
      modes: { core: "focus", legs: "maintain" },
    });
  });

  it("turns balanced into custom with no from", () => {
    expect(withMode({ goals: [] }, "core", "maintain")).toEqual({
      goals: [],
      custom: true,
      modes: { ...allNormal, core: "maintain" },
    });
  });
});

describe("toggleGoal", () => {
  it("adds and removes a named goal, keeping the list's order", () => {
    expect(toggleGoal({ goals: [] }, "front_lever")).toEqual({ goals: ["front_lever"] });
    expect(toggleGoal({ goals: ["front_lever"] }, "hspu")).toEqual({
      goals: ["hspu", "front_lever"],
    });
    expect(toggleGoal({ goals: ["hspu", "front_lever"] }, "hspu")).toEqual({
      goals: ["front_lever"],
    });
  });

  it("gives balanced when the last pick is taken off", () => {
    expect(toggleGoal({ goals: ["hspu"] }, "hspu")).toEqual({ goals: [] });
  });

  it("clears every pick on balanced", () => {
    expect(toggleGoal({ goals: ["hspu", "legs"] }, "balanced")).toEqual({ goals: [] });
  });

  it("turns the picks into custom, copying the merged modes", () => {
    expect(toggleGoal({ goals: ["hspu", "legs"] }, "custom")).toEqual({
      goals: [],
      custom: true,
      from: ["hspu", "legs"],
      modes: {
        ...allNormal,
        vertical_push: "focus",
        horizontal_push: "maintain",
        legs: "focus",
      },
    });
    expect(toggleGoal({ goals: [] }, "custom")).toEqual({
      goals: [],
      custom: true,
      modes: allNormal,
    });
  });

  it("does nothing on custom while already custom", () => {
    const s: GoalSetting = { goals: [], custom: true, from: ["hspu"], modes: { core: "focus" } };
    expect(toggleGoal(s, "custom")).toBe(s);
  });

  it("leaves custom and starts the picks from the tapped goal", () => {
    const s: GoalSetting = { goals: [], custom: true, from: ["hspu"], modes: { core: "focus" } };
    expect(toggleGoal(s, "legs")).toEqual({ goals: ["legs"] });
    expect(toggleGoal(s, "hspu")).toEqual({ goals: ["hspu"] });
    expect(toggleGoal(s, "balanced")).toEqual({ goals: [] });
  });
});

describe("isPicked", () => {
  it("marks the picked goals, balanced with none, and custom on custom", () => {
    expect(isPicked({ goals: [] }, "balanced")).toBe(true);
    expect(isPicked({ goals: ["hspu"] }, "balanced")).toBe(false);
    expect(isPicked({ goals: ["hspu"] }, "hspu")).toBe(true);
    expect(isPicked({ goals: ["hspu"] }, "legs")).toBe(false);
    expect(isPicked({ goals: [], custom: true, from: ["hspu"] }, "custom")).toBe(true);
    expect(isPicked({ goals: [], custom: true, from: ["hspu"] }, "hspu")).toBe(false);
    expect(isPicked({ goals: [], custom: true }, "balanced")).toBe(false);
  });
});

describe("goalLabel", () => {
  it("names the picked goals, joined with +", () => {
    expect(goalLabel({ goals: ["hspu"] })).toBe("Handstand push-up");
    expect(goalLabel({ goals: ["hspu", "front_lever"] })).toBe("Handstand push-up + Front lever");
    expect(goalLabel({ goals: [] })).toBe("Full body");
    expect(goalLabel({ goals: ["pull_up", "glutes"] })).toBe("Pull-up strength + Glutes");
  });

  it("names a custom mix by its focus patterns, not the goals it began as", () => {
    expect(
      goalLabel({
        goals: [],
        custom: true,
        from: ["hspu", "pull_up"],
        modes: { vertical_pull: "focus", legs: "maintain", vertical_push: "focus" },
      })
    ).toBe("Focus: Vertical pull, Vertical push");
  });

  it("reads plain Custom with nothing on focus", () => {
    expect(goalLabel({ goals: [], custom: true, modes: {} })).toBe("Custom");
    expect(
      goalLabel({ goals: [], custom: true, from: ["hspu"], modes: { legs: "maintain" } })
    ).toBe("Custom");
  });
});

describe("goalForWhy", () => {
  it("names the picked goals that gave the pattern its mode, joined with and", () => {
    const s: GoalSetting = { goals: ["hspu", "legs"] };
    expect(goalForWhy(s, "horizontal_push")).toBe("Handstand push-up and Legs / running");
    // Legs' maintain lost to Handstand push-up's focus, so only that goal is named
    expect(goalForWhy(s, "vertical_push")).toBe("Handstand push-up");
    expect(goalForWhy(s, "legs")).toBe("Legs / running");
  });

  it("names one goal on its own", () => {
    expect(goalForWhy({ goals: ["front_lever"] }, "core")).toBe("Front lever");
  });

  it("gives your goal on custom", () => {
    expect(
      goalForWhy({ goals: [], custom: true, from: ["hspu"], modes: {} }, "vertical_push")
    ).toBe("your goal");
  });
});

describe("texts", () => {
  it("has the spec's why-it-matters text for each pattern with a range", () => {
    expect(WHY_IT_MATTERS).toEqual({
      vertical_pull:
        "Pull-ups and chin-ups build the back and biceps, and balance all the pressing you do overhead.",
      horizontal_pull:
        "Rows pull the shoulder blades back. They balance pushing and help keep the shoulders healthy.",
      vertical_push:
        "Overhead pressing builds the shoulders and triceps that handstands and handstand push-ups stand on.",
      horizontal_push:
        "Push-ups and dips keep the chest and the front of the shoulder strong, and build the lockout that pressing uses.",
      straight_arm:
        "Straight-arm work trains the lats and toughens the elbows for levers and planche.",
      legs: "Legs are your biggest muscles. Training them keeps you strong for running, jumping and everyday life.",
      core: "A strong trunk holds the hollow and arch lines that every skill depends on.",
      wrist_forearm:
        "Strong wrists and forearms take the load of handstands and hanging, and hold up better.",
      mobility: "Mobility work keeps the range your skills need and helps joints feel good.",
    });
  });

  it("has the spec's maintain line", () => {
    expect(MAINTAIN_LINE).toBe(
      "A few sets a week hold your strength, as long as they stay hard: the same level and effort as when you built it."
    );
  });
});
