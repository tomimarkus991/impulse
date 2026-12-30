import { describe, expect, it } from "@jest/globals";
import {
  bestLine,
  bestText,
  eventDetail,
  eventValue,
  goalBestLabel,
  headlineBest,
  oneRmText,
} from "../format";
import type { Best } from "../records";
import type { ExerciseSetting } from "../../settings";

const names = new Map([["red", "Red"], ["green", "Green"]]);
const NOW = new Date("2025-12-10T12:00:00.000Z");

describe("bestText", () => {
  it("formats each kind", () => {
    expect(bestText("load", { load: { kg: 22.5, reps: 3, seconds: null, at: "" } } as Best, names, [])).toBe("+22.5 kg × 3");
    expect(bestText("reps", { reps: { reps: 14, at: "" } } as Best, names, [])).toBe("14 reps");
    expect(bestText("reps", { reps: { reps: 1, at: "" } } as Best, names, [])).toBe("1 rep");
    expect(bestText("hold", { hold: { seconds: 18, at: "" } } as Best, names, [])).toBe("18 s");
    expect(bestText("band", { band: { assist: 40, bandIds: ["red", "green"], at: "" } } as Best, names, [])).toBe("Red + Green");
    expect(bestText("band", { band: { none: true, since: "" } } as Best, names, [])).toBe("No band");
  });

  it("formats a setting best with its values and reps or seconds", () => {
    const notch: ExerciseSetting = { id: "notch", name: "Notch", type: "number", unit: "notch", step: 1, harder: "higher" };
    const feet: ExerciseSetting = { id: "feet", name: "Feet", type: "list", options: [{ id: "bench", name: "Bench" }, { id: "chair", name: "Chair" }] };
    const touch: ExerciseSetting = { id: "touch", name: "Touch", type: "list", options: [{ id: "nose", name: "Nose" }, { id: "neck", name: "Neck" }] };
    const reps = { setting: { values: { notch: 9 }, reps: 5, seconds: null, at: "" }, lastTrained: "" } as Best;
    expect(bestText("setting", reps, names, [notch])).toBe("Notch 9 × 5 reps");
    const hold = { setting: { values: { feet: "chair", touch: "neck" }, reps: null, seconds: 15, at: "" }, lastTrained: "" } as Best;
    expect(bestText("setting", hold, names, [feet, touch])).toBe("Chair · Neck 15 s");
  });
});

describe("headlineBest", () => {
  it("picks the first kind in table order", () => {
    expect(headlineBest({ reps: { reps: 14, at: "" }, hold: { seconds: 5, at: "" }, lastTrained: "" })).toBe("reps");
  });
});

describe("eventDetail", () => {
  it("says what the event was and when", () => {
    expect(eventDetail({ type: "pr", kind: "load", startedAt: "2025-12-08T08:00:00.000Z" }, NOW)).toBe("Heaviest load · 2 days ago");
    expect(eventDetail({ type: "first", startedAt: "2025-11-12T08:00:00.000Z" }, NOW)).toBe("First time logged · 12 Nov");
    expect(eventDetail({ type: "no_band", startedAt: "2025-11-06T08:00:00.000Z" }, NOW)).toBe("First time without a band · 6 Nov");
  });
});

describe("eventValue", () => {
  it("shows a setting PR's values with its reps", () => {
    const notch: ExerciseSetting = { id: "notch", name: "Notch", type: "number", unit: "notch", step: 1, harder: "higher" };
    const e = { type: "pr", kind: "setting", values: { anyReps: 5, anySeconds: null }, settings: { notch: 9 }, segments: [] };
    expect(eventValue(e as never, names, [notch])).toBe("Notch 9 × 5 reps");
  });
  it("shows a first time's settings with its reps or seconds", () => {
    const notch: ExerciseSetting = { id: "notch", name: "Notch", type: "number", unit: "notch", step: 1, harder: "higher" };
    const segments = [{ kind: "full", side: "both", reps: 8, seconds: null, loadKg: null, bands: [] }];
    const first = { type: "first", values: { anyReps: 8, anySeconds: null }, settings: { notch: 8 }, segments };
    expect(eventValue(first as never, names, [notch])).toBe("Notch 8 × 8 reps");
    // Without values it stays the plain count
    expect(eventValue({ ...first, settings: {} } as never, names, [notch])).toBe("8 reps");
  });
  it("shows the PR's own value", () => {
    expect(eventValue({ type: "pr", kind: "load", values: { kg: 22.5 }, segments: [{ kind: "full", side: "both", reps: 3, seconds: null, loadKg: 22.5, bands: [] }] } as never, names, [])).toBe("+22.5 kg × 3");
  });
  it("takes the count from the segment holding the PR value", () => {
    const full = (p: object) => ({ kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p });
    expect(eventValue({ type: "pr", kind: "load", values: { kg: 22.5 }, segments: [full({ reps: 5, loadKg: 20 }), full({ reps: 3, loadKg: 22.5 })] } as never, names, [])).toBe("+22.5 kg × 3");
    const red = [{ equipmentId: "red", wraps: 1 }];
    const green = [{ equipmentId: "green", wraps: 1 }];
    expect(eventValue({ type: "pr", kind: "band", values: { bandIds: ["red"] }, segments: [full({ reps: 8, bands: green }), full({ reps: 4, bands: red })] } as never, names, [])).toBe("Red × 4");
  });
  it("leaves out the count when there is none", () => {
    expect(eventValue({ type: "pr", kind: "load", values: { kg: 22.5 }, segments: [{ kind: "full", side: "both", reps: null, seconds: null, loadKg: 22.5, bands: [] }] } as never, names, [])).toBe("+22.5 kg");
  });
});

describe("oneRmText", () => {
  it("signs added kg for a bodyweight exercise and rounds to whole kg", () => {
    expect(oneRmText(36.3, "bodyweight")).toBe("+36 kg");
    expect(oneRmText(-9.6, "bodyweight")).toBe("−10 kg");
    expect(oneRmText(0.2, "bodyweight")).toBe("0 kg");
  });
  it("gives the total for a weighted exercise", () => {
    expect(oneRmText(99.6, "external")).toBe("100 kg");
  });
});

describe("seconds of a minute or more", () => {
  it("read in minutes, as everywhere else", () => {
    expect(bestText("hold", { hold: { seconds: 720, at: "" } } as Best, names, [])).toBe("12 min");
    expect(bestText("hold", { hold: { seconds: 90, at: "" } } as Best, names, [])).toBe("1:30");
    expect(bestText("hold", { hold: { seconds: 59, at: "" } } as Best, names, [])).toBe("59 s");
    expect(
      bestText("load", { load: { kg: 10, reps: null, seconds: 60, at: "" } } as Best, names, [])
    ).toBe("+10 kg × 1 min");
    expect(
      eventValue(
        { type: "pr", kind: "hold", values: { seconds: 120 }, segments: [] } as never,
        names,
        []
      )
    ).toBe("2 min");
    const first = {
      type: "first",
      values: {},
      segments: [{ kind: "full", side: "both", reps: null, seconds: 75, loadKg: null, bands: [] }],
    };
    expect(eventValue(first as never, names, [])).toBe("1:15");
  });
});

describe("bestLine", () => {
  const today = "2025-12-10T08:00:00.000Z";
  it("gives the best its own date when it isn't from the last workout", () => {
    const b = {
      load: { kg: 30, reps: 5, seconds: null, at: "2024-08-20T08:00:00.000Z" },
      lastTrained: today,
    } as Best;
    expect(bestLine(b, names, [], NOW)).toBe("Best +30 kg × 5, 20 Aug 2024 · trained today");
  });
  it("says the day once when the best is from the last workout", () => {
    const b = { reps: { reps: 14, at: today }, lastTrained: today } as Best;
    expect(bestLine(b, names, [], NOW)).toBe("Best 14 reps · today");
  });
  it("dates No band from when it began", () => {
    const b = {
      band: { none: true, since: "2025-10-27T08:00:00.000Z" },
      lastTrained: today,
    } as Best;
    expect(bestLine(b, names, [], NOW)).toBe("Best No band since 27 Oct · trained today");
  });
  it("is the last trained day alone with no best", () => {
    expect(bestLine({ lastTrained: "2025-12-08T08:00:00.000Z" }, names, [], NOW)).toBe(
      "2 days ago"
    );
  });
});

describe("goalBestLabel", () => {
  it("says a plan's best is picked by estimated max, not by heaviest load", () => {
    expect(goalBestLabel("plan")).toBe("best by est. max");
    expect(goalBestLabel("goal")).toBe("best ever");
  });
});
