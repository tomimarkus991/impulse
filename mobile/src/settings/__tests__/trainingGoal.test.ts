import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { getTrainingGoal, parseTrainingGoal, setTrainingGoal } from "../trainingGoal";

const parse = (v: unknown) => parseTrainingGoal(JSON.stringify(v));

describe("parseTrainingGoal", () => {
  it("is balanced with nothing saved", () => {
    expect(parseTrainingGoal(null)).toEqual({ goals: [] });
  });

  it("is balanced for bad JSON", () => {
    expect(parseTrainingGoal("{nope")).toEqual({ goals: [] });
    expect(parseTrainingGoal("42")).toEqual({ goals: [] });
    expect(parseTrainingGoal("null")).toEqual({ goals: [] });
  });

  it("keeps the picked goals in the list's order, dropping unknown and repeated ones", () => {
    expect(parse({ goals: ["front_lever", "hspu"] })).toEqual({ goals: ["hspu", "front_lever"] });
    expect(parse({ goals: ["planche", "hspu", "hspu", "balanced", "custom"] })).toEqual({
      goals: ["hspu"],
    });
    expect(parse({ goals: "hspu" })).toEqual({ goals: [] });
    expect(parse({ goals: ["glutes", "legs"] })).toEqual({ goals: ["legs", "glutes"] });
  });

  it("drops an unknown mode on custom", () => {
    expect(parse({ goals: [], custom: true, modes: { core: "max", legs: "focus" } })).toEqual({
      goals: [],
      custom: true,
      modes: { legs: "focus" },
    });
  });

  it("drops arms and cardio, which have no range", () => {
    expect(
      parse({
        goals: [],
        custom: true,
        modes: { arms: "focus", cardio: "maintain", core: "maintain" },
      })
    ).toEqual({ goals: [], custom: true, modes: { core: "maintain" } });
  });

  it("keeps only named goals in from", () => {
    expect(parse({ goals: [], custom: true, from: ["planche", "legs", "balanced"] })).toEqual({
      goals: [],
      custom: true,
      modes: {},
      from: ["legs"],
    });
    expect(parse({ goals: [], custom: true, from: ["custom"] })).toEqual({
      goals: [],
      custom: true,
      modes: {},
    });
  });

  it("round-trips a valid custom value", () => {
    const s = {
      goals: [],
      custom: true,
      from: ["hspu", "front_lever"],
      modes: { vertical_push: "focus", horizontal_push: "maintain", core: "normal" },
    };
    expect(parse(s)).toEqual(s);
  });

  describe("the old one-goal shape", () => {
    it("reads a named goal as one pick", () => {
      expect(parse({ goal: "hspu" })).toEqual({ goals: ["hspu"] });
    });

    it("reads balanced, or an unknown goal, as no picks", () => {
      expect(parse({ goal: "balanced" })).toEqual({ goals: [] });
      expect(parse({ goal: "planche" })).toEqual({ goals: [] });
    });

    it("reads custom with its modes and from", () => {
      expect(
        parse({ goal: "custom", modes: { core: "focus", arms: "focus" }, from: "hspu" })
      ).toEqual({ goals: [], custom: true, modes: { core: "focus" }, from: ["hspu"] });
    });

    it("drops a from of balanced, which names no goal now", () => {
      expect(parse({ goal: "custom", modes: {}, from: "balanced" })).toEqual({
        goals: [],
        custom: true,
        modes: {},
      });
    });
  });
});

describe("trainingGoal", () => {
  it("saves and reads the setting", () => {
    expect(getTrainingGoal()).toEqual({ goals: [] });
    setTrainingGoal({ goals: [], custom: true, from: ["legs"], modes: { core: "focus" } });
    expect(getTrainingGoal()).toEqual({
      goals: [],
      custom: true,
      from: ["legs"],
      modes: { core: "focus" },
    });
  });
});
