import { describe, expect, it } from "@jest/globals";
import { advance, START, toggleGoalPick, type Flow, type FlowAction, type Save } from "../flow";

const at = (step: Flow["step"], more: Partial<Flow> = {}): Flow => ({ ...START, step, ...more });
const run = (f: Flow, ...actions: FlowAction[]) => {
  let flow = f;
  const saves: Save[] = [];
  for (const a of actions) {
    const r = advance(flow, a);
    flow = r.flow;
    if (r.save) saves.push(r.save);
  }
  return { flow, saves };
};

describe("the steps", () => {
  it("goes welcome, level, place, goal, notifications, done", () => {
    const steps: Flow["step"][] = [];
    let f = START;
    for (let i = 0; i < 5; i++) {
      f = advance(f, { type: "next" }).flow;
      steps.push(f.step);
    }
    expect(steps).toEqual(["level", "place", "goal", "notify", "done"]);
  });

  it("goes back one screen, and stays on Welcome", () => {
    expect(run(at("goal"), { type: "back" }).flow.step).toBe("place");
    expect(run(START, { type: "back" }).flow.step).toBe("welcome");
  });
});

describe("Skip", () => {
  it("moves on and saves nothing on every question", () => {
    for (const step of ["level", "place", "goal", "notify"] as const) {
      const { saves } = run(at(step), { type: "next" });
      expect(saves).toEqual([]);
    }
  });

  it("saves nothing even after a half-made answer", () => {
    const { saves, flow } = run(
      at("place"),
      { type: "place", place: "home" },
      { type: "gear", gear: ["bar"] },
      { type: "next" }
    );
    expect(saves).toEqual([]);
    expect(flow.step).toBe("goal");
  });
});

describe("Level", () => {
  it("saves the picked level and moves on", () => {
    const { saves, flow } = run(at("level"), { type: "level", level: "advanced" });
    expect(saves).toEqual([{ kind: "level", level: "advanced" }]);
    expect(flow.step).toBe("place");
  });

  it("keeps the picked level ticked after going back", () => {
    const { flow } = run(at("level"), { type: "level", level: "advanced" }, { type: "back" });
    expect(flow).toMatchObject({ step: "level", level: "advanced" });
  });
});

describe("Where you train", () => {
  it("saves Gym with no gear and moves on at once", () => {
    const { saves, flow } = run(at("place"), { type: "place", place: "gym" });
    expect(saves).toEqual([{ kind: "place", place: { place: "gym", gear: [] } }]);
    expect(flow.step).toBe("goal");
  });

  it("asks for home gear first, then saves it on Next", () => {
    const picked = run(at("place"), { type: "place", place: "both" });
    expect(picked.saves).toEqual([]);
    expect(picked.flow.step).toBe("place");
    const { saves, flow } = run(
      picked.flow,
      { type: "gear", gear: ["rings", "bar"] },
      { type: "placeNext" }
    );
    expect(saves).toEqual([{ kind: "place", place: { place: "both", gear: ["rings", "bar"] } }]);
    expect(flow.step).toBe("goal");
  });

  it("clears the gear when Gym is picked after Home", () => {
    const { saves } = run(
      at("place"),
      { type: "place", place: "home" },
      { type: "gear", gear: ["bar"] },
      { type: "place", place: "gym" }
    );
    expect(saves).toEqual([{ kind: "place", place: { place: "gym", gear: [] } }]);
  });
});

describe("Goal", () => {
  it("lets Balanced and the other goals clear each other", () => {
    expect(toggleGoalPick(["hspu", "legs"], "balanced")).toEqual(["balanced"]);
    expect(toggleGoalPick(["balanced"], "pull_up")).toEqual(["pull_up"]);
    expect(toggleGoalPick(["pull_up"], "hspu")).toEqual(["hspu", "pull_up"]);
    expect(toggleGoalPick(["hspu", "pull_up"], "hspu")).toEqual(["pull_up"]);
    expect(toggleGoalPick(["balanced"], "balanced")).toEqual([]);
    expect(toggleGoalPick(["glutes"], "hspu")).toEqual(["hspu", "glutes"]);
  });

  it("saves the picks on Next, Balanced as no goals", () => {
    const named = run(at("goal"), { type: "goal", goal: "front_lever" }, { type: "goalNext" });
    expect(named.saves).toEqual([{ kind: "goal", goal: { goals: ["front_lever"] } }]);
    expect(named.flow.step).toBe("notify");
    const balanced = run(at("goal"), { type: "goal", goal: "balanced" }, { type: "goalNext" });
    expect(balanced.saves).toEqual([{ kind: "goal", goal: { goals: [] } }]);
  });

  it("waits on Next with nothing picked", () => {
    const { saves, flow } = run(at("goal"), { type: "goalNext" });
    expect(saves).toEqual([]);
    expect(flow.step).toBe("goal");
  });
});
