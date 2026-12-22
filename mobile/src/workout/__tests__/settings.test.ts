import { describe, expect, it } from "@jest/globals";
import {
  compareBySettings,
  currentValues,
  lastTimeText,
  lowerIsHarder,
  parseExerciseSettings,
  parseSetSettings,
  serializeSetSettings,
  settingAxisText,
  settingRank,
  settingsText,
  settingSummary,
  shiftNumber,
  startSettings,
  validSetting,
  type ExerciseSetting,
  type ListSetting,
  type NumberSetting,
} from "../settings";

const notch: NumberSetting = { id: "notch", name: "Notch", type: "number", unit: "notch", step: 1, harder: "higher" };
const cm: NumberSetting = { id: "cm", name: "Feet", type: "number", unit: "cm", step: 5, harder: "lower" };
const feet: ListSetting = {
  id: "feet", name: "Feet", type: "list",
  options: [{ id: "bench", name: "Bench" }, { id: "chair", name: "Chair" }, { id: "step", name: "Step" }, { id: "floor", name: "Floor" }],
};
const touch: ListSetting = {
  id: "touch", name: "Touch", type: "list",
  options: [{ id: "nose", name: "Nose" }, { id: "chin", name: "Chin" }, { id: "neck", name: "Neck" }, { id: "chest", name: "Chest" }],
};

describe("parseExerciseSettings", () => {
  it("reads null and broken text as null, and [] as no settings", () => {
    expect(parseExerciseSettings(null)).toBeNull();
    expect(parseExerciseSettings("{oops")).toBeNull();
    expect(parseExerciseSettings('{"a":1}')).toBeNull();
    expect(parseExerciseSettings("[]")).toEqual([]);
  });
  it("keeps valid settings, drops broken ones, and keeps at most 2", () => {
    const text = JSON.stringify([notch, { id: "x", name: "Bad", type: "list", options: [{ id: "a", name: "A" }] }, feet, touch]);
    expect(parseExerciseSettings(text)).toEqual([notch, feet]);
  });
  it("drops a number with no step above 0", () => {
    expect(parseExerciseSettings(JSON.stringify([{ ...notch, step: 0 }]))).toEqual([]);
  });
});

describe("parseSetSettings / serializeSetSettings", () => {
  it("reads numbers and option ids, and empty as null", () => {
    expect(parseSetSettings('{"notch":8,"feet":"chair","x":null}')).toEqual({ notch: 8, feet: "chair" });
    expect(parseSetSettings("{}")).toBeNull();
    expect(parseSetSettings(null)).toBeNull();
    expect(parseSetSettings("[1]")).toBeNull();
  });
  it("stores an empty map as null", () => {
    expect(serializeSetSettings({})).toBeNull();
    expect(serializeSetSettings(undefined)).toBeNull();
    expect(serializeSetSettings({ notch: 8 })).toBe('{"notch":8}');
  });
});

describe("settingRank", () => {
  it("follows a number's direction and a list's position", () => {
    expect(settingRank(notch, 8)).toBe(8);
    expect(settingRank(cm, 30)).toBe(-30);
    expect(settingRank(feet, "step")).toBe(2);
  });
  it("is null for a missing value or a removed option", () => {
    expect(settingRank(notch, undefined)).toBeNull();
    expect(settingRank(feet, "box")).toBeNull();
    expect(settingRank(notch, "chair")).toBeNull();
  });
});

describe("compareBySettings", () => {
  const both = [feet, touch];
  it("compares the first setting, then the second, then reps or seconds", () => {
    expect(compareBySettings({ values: { feet: "step", touch: "nose" }, work: 5 }, { values: { feet: "chair", touch: "chest" }, work: 60 }, both)).toBeGreaterThan(0);
    expect(compareBySettings({ values: { feet: "chair", touch: "neck" }, work: 5 }, { values: { feet: "chair", touch: "chin" }, work: 60 }, both)).toBeGreaterThan(0);
    expect(compareBySettings({ values: { feet: "chair", touch: "neck" }, work: 10 }, { values: { feet: "chair", touch: "neck" }, work: 15 }, both)).toBeLessThan(0);
    expect(compareBySettings({ values: { feet: "chair", touch: "neck" }, work: 10 }, { values: { feet: "chair", touch: "neck" }, work: 10 }, both)).toBe(0);
  });
  it("puts a set missing a value below one that has it", () => {
    expect(compareBySettings({ values: null, work: 99 }, { values: { feet: "bench" }, work: 1 }, both)).toBeLessThan(0);
    expect(compareBySettings({ values: { feet: "box" }, work: 99 }, { values: { feet: "bench" }, work: 1 }, both)).toBeLessThan(0);
  });
  it("counts a lower number as harder when lower is harder", () => {
    expect(compareBySettings({ values: { cm: 20 }, work: 5 }, { values: { cm: 30 }, work: 9 }, [cm])).toBeGreaterThan(0);
  });
});

describe("text", () => {
  it("shows values as chips text, and — for a missing or removed one", () => {
    expect(settingsText([notch], { notch: 8 })).toBe("notch 8");
    expect(settingsText([cm], { cm: 30 })).toBe("feet 30 cm");
    expect(settingsText([{ ...cm, unit: "" }], { cm: 30 })).toBe("feet 30");
    expect(settingsText([feet, touch], { feet: "chair", touch: "neck" })).toBe("Chair · Neck");
    expect(settingsText([feet, touch], { feet: "box" })).toBe("— · —");
  });
  it("sums a setting up for the form", () => {
    expect(settingSummary(feet)).toBe("List · Bench → Chair → Step → Floor");
    expect(settingSummary(notch)).toBe("Number · notch, higher is harder");
  });
  it("labels the chart axis", () => {
    expect(settingAxisText(feet, 2)).toBe("Step");
    expect(settingAxisText(notch, 7)).toBe("7");
    // A lower-is-harder number is charted as its rank, −30
    expect(settingAxisText(cm, -30)).toBe("30");
  });
  it("says last time's values from the newest set that has any", () => {
    expect(lastTimeText([notch], [{ notch: 6 }, { notch: 7 }, undefined])).toBe("last time notch 7");
    expect(lastTimeText([notch], [undefined])).toBeNull();
  });
});

describe("startSettings", () => {
  it("starts from this workout's last finished set, then last time's", () => {
    expect(startSettings([notch], [{ notch: 7 }, { notch: 8 }], [{ notch: 5 }])).toEqual({ notch: 8 });
    expect(startSettings([notch], [], [{ notch: 5 }, { notch: 6 }])).toEqual({ notch: 6 });
  });
  it("starts a list at its first option and a number empty", () => {
    expect(startSettings([notch, feet], [], [])).toEqual({ feet: "bench" });
  });
  it("replaces a removed option with the first one", () => {
    expect(startSettings([feet], [{ feet: "box" }], [])).toEqual({ feet: "bench" });
  });
});

describe("shiftNumber / validSetting", () => {
  it("steps from empty, and never below 0", () => {
    expect(shiftNumber(notch, undefined, 1)).toBe(1);
    expect(shiftNumber(notch, 8, -1)).toBe(7);
    expect(shiftNumber(notch, 0.5, -1)).toBe(0);
    expect(shiftNumber({ ...notch, step: 0.1 }, 0.2, 1)).toBe(0.3);
  });
  it("clears the value with − from 0 or from empty", () => {
    expect(shiftNumber(notch, 0, -1)).toBeUndefined();
    expect(shiftNumber(notch, undefined, -1)).toBeUndefined();
    expect(shiftNumber(notch, 1, -1)).toBe(0);
  });
  it("needs a name, a step above 0, and 2 named options", () => {
    expect(validSetting(notch)).toBe(true);
    expect(validSetting({ ...notch, name: " " })).toBe(false);
    expect(validSetting({ ...notch, step: 0 })).toBe(false);
    expect(validSetting({ ...feet, options: feet.options.slice(0, 1) })).toBe(false);
    expect(validSetting({ ...feet, options: [...feet.options, { id: "x", name: "" }] } as ExerciseSetting)).toBe(false);
  });
});

describe("lowerIsHarder", () => {
  it("is true only for a lower-is-harder number", () => {
    expect(lowerIsHarder(cm)).toBe(true);
    expect(lowerIsHarder(notch)).toBe(false);
    expect(lowerIsHarder(feet)).toBe(false);
    expect(lowerIsHarder(undefined)).toBe(false);
  });
});

describe("currentValues", () => {
  it("keeps only the values of settings the exercise has now", () => {
    expect(currentValues([cm, touch], { feet: "bench", touch: "chest", cm: 30 })).toEqual({ touch: "chest", cm: 30 });
  });
  it("gives undefined back for undefined, and {} when nothing is left", () => {
    expect(currentValues([cm], undefined)).toBeUndefined();
    expect(currentValues([], { feet: "bench" })).toEqual({});
  });
});
