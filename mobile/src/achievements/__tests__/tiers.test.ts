import { describe, expect, it } from "@jest/globals";
import { animates, hueMatrix, hueShift, tierLayers, tilts, visualTier } from "../tiers";

describe("tierLayers", () => {
  it("gives Chalk nothing", () => {
    expect(Object.values({ ...tierLayers("chalk"), palette: false }).some(Boolean)).toBe(false);
  });
  it("keeps the lower tiers' effects", () => {
    expect(tierLayers("holo")).toMatchObject({
      sweep: true,
      glow: true,
      holo: true,
      brushed: false,
      foil: false,
    });
    expect(tierLayers("foil")).toMatchObject({ holo: true, brushed: true, foil: true });
  });
  it("makes Mural frameless full art and Living Mural drift", () => {
    expect(tierLayers("mural")).toMatchObject({ mural: true, frameless: true, drift: false });
    expect(tierLayers("living_mural")).toMatchObject({ mural: true, drift: true, foil: true });
  });
  it("gives Gold sparks in gold and Prism everything", () => {
    expect(tierLayers("gold")).toMatchObject({ sparks: true, palette: "gold", prism: false });
    expect(tierLayers("gold").mural).toBe(false);
    expect(tierLayers("prism")).toMatchObject({ sparks: true, prism: true, palette: "prism" });
  });
});

describe("visualTier", () => {
  it("shows a Mural with no scene as Foil", () => {
    expect(visualTier("mural", false)).toBe("foil");
    expect(visualTier("living_mural", false)).toBe("foil");
    expect(visualTier("mural", true)).toBe("mural");
    expect(visualTier("gold", false)).toBe("gold");
  });
});

describe("animates", () => {
  it("animates large cards, only Gold and Prism in the grid, never thumbs", () => {
    expect(animates("chalk", "large")).toBe(true);
    expect(animates("gold", "grid")).toBe(true);
    expect(animates("prism", "grid")).toBe(true);
    expect(animates("foil", "grid")).toBe(false);
    expect(animates("prism", "thumb")).toBe(false);
  });
  it("tilts only large cards", () => {
    expect(tilts("large")).toBe(true);
    expect(tilts("grid")).toBe(false);
  });
});

describe("hue", () => {
  it("rotates a hex colour", () => {
    expect(hueShift("#FF0000", 120)).toBe("#00FF00");
    expect(hueShift("#808080", 90)).toBe("#808080");
  });
  it("has an identity matrix at 0°", () => {
    const m = hueMatrix(0);
    expect(m).toHaveLength(20);
    const id = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    m.forEach((v, i) => expect(v).toBeCloseTo(id[i]));
  });
});
