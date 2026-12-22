import { describe, expect, it } from "@jest/globals";
import { changeOf, CHANGE_COLOR, weeklyBest } from "../weeklyBars";

// Local noon, so the day doesn't move across a time zone
const at = (m: number, d: number) => new Date(2026, m - 1, d, 12).toISOString();
const monday = (m: number, d: number) => new Date(2026, m - 1, d).toISOString();

describe("weeklyBest", () => {
  it("gives one bar per Monday week with the week's best value", () => {
    // Mon 7 Dec and Fri 11 Dec share a week; Tue 15 Dec starts the next
    const bars = weeklyBest(
      [
        { at: at(12, 7), value: 8 },
        { at: at(12, 11), value: 10 },
        { at: at(12, 15), value: 9 },
      ],
      "reps"
    );
    expect(bars).toEqual([
      { weekStart: monday(12, 7), value: 10 },
      { weekStart: monday(12, 14), value: 9 },
    ]);
  });

  it("counts a Sunday in the week that began the Monday before", () => {
    const bars = weeklyBest(
      [
        { at: at(12, 8), value: 5 },
        { at: at(12, 13), value: 6 },
      ],
      "reps"
    );
    expect(bars).toEqual([{ weekStart: monday(12, 7), value: 6 }]);
  });

  it("leaves weeks without a session out", () => {
    const bars = weeklyBest(
      [
        { at: at(11, 30), value: 4 },
        { at: at(12, 16), value: 5 },
      ],
      "reps"
    );
    expect(bars.map(b => b.weekStart)).toEqual([monday(11, 30), monday(12, 14)]);
  });

  it("sorts the bars oldest first whatever order the points come in", () => {
    const bars = weeklyBest(
      [
        { at: at(12, 16), value: 5 },
        { at: at(12, 1), value: 4 },
      ],
      "time"
    );
    expect(bars.map(b => b.value)).toEqual([4, 5]);
  });

  it("takes the lightest band help, which is the highest (least negative) value", () => {
    const bars = weeklyBest(
      [
        { at: at(12, 8), value: -20 },
        { at: at(12, 9), value: -10 },
      ],
      "band"
    );
    expect(bars).toEqual([{ weekStart: monday(12, 7), value: -10 }]);
  });

  it("adds the sessions up for volume, as it counts sets in a week", () => {
    const bars = weeklyBest(
      [
        { at: at(12, 8), value: 3 },
        { at: at(12, 10), value: 4 },
      ],
      "volume"
    );
    expect(bars).toEqual([{ weekStart: monday(12, 7), value: 7 }]);
  });

  it("gives no bars without points", () => {
    expect(weeklyBest([], "reps")).toEqual([]);
  });
});

describe("changeOf", () => {
  it("is green with a plus when up", () => {
    expect(changeOf(2, "")).toEqual({ text: "+2", tone: "up" });
    expect(CHANGE_COLOR.up).toBe("#30D158");
  });

  it("is grey ±0 when the same", () => {
    expect(changeOf(0, " kg")).toEqual({ text: "±0", tone: "same" });
    expect(CHANGE_COLOR.same).toBe("#a1a1a6");
  });

  it("can show the opposite sign while keeping the tone, for a lower-is-harder number", () => {
    // 8 → 6 on a lower-is-harder number: a rank change of +2, shown as −2, still better
    expect(changeOf(2, "", true)).toEqual({ text: "−2", tone: "up" });
    expect(changeOf(-1, "", true)).toEqual({ text: "+1", tone: "down" });
  });

  it("is orange with a minus sign when down", () => {
    expect(changeOf(-2.5, " kg")).toEqual({ text: "−2.5 kg", tone: "down" });
    expect(CHANGE_COLOR.down).toBe("#FF9F0A");
  });

  it("rounds to one decimal, so float noise reads as the same", () => {
    expect(changeOf(0.04, " s")).toEqual({ text: "±0", tone: "same" });
    expect(changeOf(1.26, " kg")?.text).toBe("+1.3 kg");
  });

  it("is nothing without a session to compare against", () => {
    expect(changeOf(null, "")).toBeNull();
  });
});
