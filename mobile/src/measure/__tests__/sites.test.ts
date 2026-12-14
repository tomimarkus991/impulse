import { describe, expect, it } from "@jest/globals";
import { DEFAULT_SITES, orderSites, SITES } from "../sites";

describe("orderSites", () => {
  it("orders any picked keys top to bottom", () => {
    expect(orderSites(["calf", "waist", "chest", "neck", "upperArmFlexed"])).toEqual([
      "neck", "chest", "upperArmFlexed", "waist", "calf",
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
    expect(SITES.filter(s => s.sided).map(s => s.key).sort()).toEqual(
      ["calf", "forearm", "thigh", "upperArmFlexed", "upperArmRelaxed"].sort()
    );
  });
});
