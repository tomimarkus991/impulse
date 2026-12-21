import { describe, expect, it } from "@jest/globals";
import { laneColor, roundAdds, roundCount, roundLabel, roundRemovals } from "../supersetLanes";

const member = (
  id: string,
  over: Partial<{ skipped: boolean; ghostCount: number; unlogged: boolean }> = {}
) => ({ id, skipped: false, ghostCount: 3, unlogged: true, ...over });

describe("laneColor", () => {
  it("gives A1 blue and A2 purple, with a 20 % badge fill and a light badge text", () => {
    expect(laneColor(0)).toEqual({ line: "#0A84FF", fill: "#0A84FF33", text: "#64D2FF" });
    expect(laneColor(1)).toEqual({ line: "#BF5AF2", fill: "#BF5AF233", text: "#DA8FFF" });
  });

  it("gives A3 and later other colours, then starts over", () => {
    const seen = new Set([0, 1, 2, 3, 4, 5].map(i => laneColor(i).line));
    expect(seen.size).toBe(6);
    expect(laneColor(6)).toEqual(laneColor(0));
  });
});

describe("roundCount", () => {
  it("is the most work rows any member has, warm-ups left out", () => {
    expect(
      roundCount([
        { rows: 4, warmups: 1 },
        { rows: 2, warmups: 0 },
      ])
    ).toBe(3);
  });

  it("is 0 with no rows", () => {
    expect(roundCount([])).toBe(0);
  });
});

describe("roundLabel", () => {
  it("names the round the next set is in", () => {
    expect(roundLabel(1, 3)).toBe("Round 2 of 3");
  });

  it("names the last round once everything is logged", () => {
    expect(roundLabel(null, 3)).toBe("Round 3 of 3");
  });
});

describe("roundAdds", () => {
  it("adds a set to every member that isn't skipped", () => {
    expect(roundAdds([member("a"), member("b", { skipped: true }), member("c")])).toEqual([
      "a",
      "c",
    ]);
  });
});

describe("roundRemovals", () => {
  it("plans each member one set fewer", () => {
    expect(roundRemovals([member("a"), member("b", { ghostCount: 2 })])).toEqual([
      { id: "a", sets: 2 },
      { id: "b", sets: 1 },
    ]);
  });

  it("leaves out members with nothing unlogged, their last planned set, or skipped", () => {
    expect(
      roundRemovals([
        member("a", { unlogged: false }),
        member("b", { ghostCount: 1 }),
        member("c", { skipped: true }),
        member("d"),
      ])
    ).toEqual([{ id: "d", sets: 2 }]);
  });
});
