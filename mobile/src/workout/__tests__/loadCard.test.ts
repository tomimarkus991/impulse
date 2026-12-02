import { describe, expect, it } from "@jest/globals";
import { loadCaption, loadNumber, stepLoad } from "../loadCard";

const band = { equipmentId: "b1", wraps: 1 as const };

describe("stepLoad", () => {
  it("steps the kg and keeps the bands", () => {
    expect(stepLoad({ loadKg: 14, bands: [band] }, 1)).toEqual({ loadKg: 15, bands: [band] });
    expect(stepLoad({ loadKg: null, bands: [] }, 1)).toEqual({ loadKg: 1, bands: [] });
  });

  it("stops at 0, stored as no kg", () => {
    expect(stepLoad({ loadKg: 1, bands: [] }, -1).loadKg).toBeNull();
    expect(stepLoad({ loadKg: null, bands: [] }, -1).loadKg).toBeNull();
  });

  it("keeps halves", () => {
    expect(stepLoad({ loadKg: 12.5, bands: [] }, 1).loadKg).toBe(13.5);
  });
});

describe("loadNumber", () => {
  it("shows added kg on bodyweight exercises", () => {
    expect(loadNumber({ loadKg: 14, bands: [] }, "bodyweight")).toBe("+14");
    expect(loadNumber({ loadKg: null, bands: [] }, "bodyweight")).toBe("+0");
  });

  it("shows the plain weight otherwise", () => {
    expect(loadNumber({ loadKg: 60, bands: [] }, "external")).toBe("60");
  });
});

describe("loadCaption", () => {
  it("names what the number is", () => {
    expect(loadCaption({ loadKg: 14, bands: [] }, "bodyweight")).toBe("added weight");
    expect(loadCaption({ loadKg: null, bands: [] }, "bodyweight")).toBe("no added weight");
    expect(loadCaption({ loadKg: 60, bands: [] }, "external")).toBe("weight");
  });
});
