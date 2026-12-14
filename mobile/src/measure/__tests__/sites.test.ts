import { describe, expect, it } from "@jest/globals";
import { BODY_HEIGHT, BODY_WIDTH } from "../../components/exercises/bodyPaths";
import { type Band, DEFAULT_SITES, orderSites, SITES } from "../sites";

describe("orderSites", () => {
  it("orders any picked keys top to bottom", () => {
    expect(orderSites(["calf", "waist", "chest", "neck", "upperArmFlexed"])).toEqual([
      "neck",
      "chest",
      "upperArmFlexed",
      "waist",
      "calf",
    ]);
  });
  it("drops unknown keys and duplicates", () => {
    expect(orderSites(["waist", "nope", "waist"] as never)).toEqual(["waist"]);
  });
});

describe("SITES", () => {
  it("has the ten sites of spec §2, four on at the start", () => {
    expect(SITES).toHaveLength(10);
    expect(DEFAULT_SITES).toEqual(["chest", "upperArmFlexed", "forearm", "waist"]);
  });
  it("measures arms, forearms, thighs and calves per side", () => {
    expect(
      SITES.filter(s => s.sided)
        .map(s => s.key)
        .sort()
    ).toEqual(["calf", "forearm", "thigh", "upperArmFlexed", "upperArmRelaxed"].sort());
  });
});

describe("site drawings", () => {
  const inBox = ([x, y, w, h]: [number, number, number, number], px: number, py: number) =>
    px >= x && px <= x + w && py >= y && py <= y + h;
  /** Both ends of a band, along its long axis */
  const ends = (b: Band) => {
    const a = (b.angle * Math.PI) / 180;
    return [1, -1].map(
      s => [b.cx + s * b.rx * Math.cos(a), b.cy + s * b.rx * Math.sin(a)] as const
    );
  };

  it.each(SITES.map(s => [s.key, s] as const))(
    "%s: tape and wrong spots fit its zoom box",
    (_, s) => {
      for (const b of [s.tape, ...s.wrong]) {
        expect(inBox(s.zoom, b.cx, b.cy)).toBe(true);
        for (const [x, y] of ends(b)) expect(inBox(s.zoom, x, y)).toBe(true);
      }
      expect(s.wrong.length).toBeLessThanOrEqual(2);
    }
  );

  it("keeps every dot on the figure and every zoom box the same shape", () => {
    for (const s of SITES) {
      expect(inBox([0, 0, BODY_WIDTH, BODY_HEIGHT], s.dot.x, s.dot.y)).toBe(true);
      expect(s.zoom[2] / s.zoom[3]).toBeCloseTo(9 / 8, 1);
    }
  });

  it("draws sided sites on the figure's left, the relaxed upper arm on the other arm", () => {
    for (const s of SITES.filter(s => s.sided)) {
      expect(s.tape.cx > BODY_WIDTH / 2).toBe(s.key !== "upperArmRelaxed");
    }
  });
});
