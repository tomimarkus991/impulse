import { describe, expect, it } from "@jest/globals";
import { readyWarmup } from "../readyWarmups";
import {
  isLeft,
  leftToDo,
  rewarmDrills,
  rewarmPick,
  spotsToRewarm,
  withoutRewarm,
} from "../rewarm";

const min = (m: number) => m * 60_000;
const row = (id: string, section: string, sets: number, planned = 3, extra = {}) => ({
  id,
  exerciseId: id,
  name: id,
  pattern: section === "accessory" ? "core" : "legs",
  section,
  status: "planned",
  plannedSets: planned,
  sets: Array.from({ length: sets }, () => ({ skipped: false, warmup: false })),
  guardrail: null,
  ...extra,
});

describe("leftToDo", () => {
  it("keeps main and accessory rows with a set not done or skipped", () => {
    const rows = [
      row("warm", "warmup", 0, 1),
      row("squat", "main", 3),
      row("lunge", "main", 1),
      row("calf", "accessory", 0),
      row("gone", "accessory", 0, 3, { status: "skipped" }),
    ];
    expect(leftToDo(rows).map(r => r.id)).toEqual(["lunge", "calf"]);
  });

  it("counts a skipped set as handled", () => {
    const r = row("squat", "main", 0, 2);
    r.sets = [
      { skipped: true, warmup: false },
      { skipped: false, warmup: false },
    ];
    expect(isLeft(r)).toBe(false);
  });

  it("doesn't count ramp-up sets", () => {
    const r = row("squat", "main", 0, 3);
    r.sets = [
      { skipped: false, warmup: true },
      { skipped: false, warmup: true },
      { skipped: false, warmup: false },
    ];
    expect(isLeft(r)).toBe(true);
  });

  it("treats 0 planned sets as one", () => {
    expect(isLeft(row("x", "main", 0, 0))).toBe(true);
    expect(isLeft(row("x", "main", 1, 0))).toBe(false);
  });
});

describe("rewarmPick", () => {
  const main = [row("squat", "main", 0)];
  const acc = [row("calf", "accessory", 0)];
  it.each([
    [min(60), main, "short"],
    [min(119), main, "short"],
    [min(120), main, "full"],
    [min(60), acc, "none"],
    [min(120), acc, "short"],
    [min(300), [], "finish"],
  ])("%p ms with %j left → %s", (ms, left, pick) => {
    expect(rewarmPick(ms as number, left as never)).toBe(pick);
  });
});

describe("rewarmDrills", () => {
  const legs = readyWarmup("legs");
  it("full is the whole ready warm-up, short its first 3, none nothing", () => {
    expect(rewarmDrills("legs", "full")).toEqual(legs.drills);
    expect(rewarmDrills("legs", "short")).toEqual(legs.drills.slice(0, 3));
    expect(rewarmDrills("legs", "none")).toEqual([]);
  });
});

describe("spotsToRewarm", () => {
  const action = {
    id: "a1",
    kind: "fix",
    undoneAt: null,
    fix: { kind: "easeSpot", spot: { kind: "joint", part: "knee" } },
  };
  const eased = (sets: number) =>
    row("squat", "main", sets, 3, {
      guardrail: {
        actionIds: ["a1"],
        easeStep: 1,
        undone: false,
        drillsSkipped: false,
      },
    });

  it("returns a live ease back in whose eased exercise is still left", () => {
    expect(spotsToRewarm([eased(1)], [action] as never).map(a => a.id)).toEqual(["a1"]);
  });

  it("skips one whose eased exercises are all done", () => {
    expect(spotsToRewarm([eased(3)], [action] as never)).toEqual([]);
  });

  it("skips an undone action", () => {
    expect(spotsToRewarm([eased(1)], [{ ...action, undoneAt: "x" }] as never)).toEqual([]);
  });
});

describe("withoutRewarm", () => {
  it("drops the re-warm rows and keeps the rest", () => {
    const rows = [
      { id: "we1", rewarm: true },
      { id: "we2", rewarm: false },
    ];
    const counts = [
      { id: "we1", workSets: 1 },
      { id: "we2", workSets: 3 },
    ];
    expect(withoutRewarm(counts, rows)).toEqual([counts[1]]);
    expect(withoutRewarm(rows, rows)).toEqual([rows[1]]);
  });
});
