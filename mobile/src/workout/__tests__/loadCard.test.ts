import { describe, expect, it } from "@jest/globals";
import { loadCaption, loadNumber, loadStepFor, stepLoad, timeStepFor, timeStepLabel } from "../loadCard";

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

  it("steps by the exercise's own step", () => {
    expect(stepLoad({ loadKg: 3, bands: [] }, 1, 0.5).loadKg).toBe(3.5);
    expect(stepLoad({ loadKg: 0.5, bands: [] }, -1, 0.5).loadKg).toBeNull();
    expect(stepLoad({ loadKg: 10, bands: [] }, -1, 2).loadKg).toBe(8);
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

describe("loadStepFor", () => {
  it("prefers the user's pick, then the library's, then 1 kg", () => {
    expect(loadStepFor(2, 0.5)).toBe(2);
    expect(loadStepFor(null, 0.5)).toBe(0.5);
    expect(loadStepFor(null, null)).toBe(1);
  });
});

describe("timeStepLabel", () => {
  it("shows seconds, and a minute as 1 min", () => {
    expect(timeStepLabel(15)).toBe("15 s");
    expect(timeStepLabel(60)).toBe("1 min");
  });
});

describe("timeStepFor", () => {
  it("steps a hold under 20 s by 1 s and longer ones by 5 s", () => {
    expect(timeStepFor(null, 15)).toBe(1);
    expect(timeStepFor(null, 19)).toBe(1);
    expect(timeStepFor(null, 20)).toBe(5);
    expect(timeStepFor(null, 45)).toBe(5);
    expect(timeStepFor(null, null)).toBe(5);
  });

  it("keeps the user's pick", () => {
    expect(timeStepFor(15, 10)).toBe(15);
    expect(timeStepFor(1, 60)).toBe(1);
  });
});
