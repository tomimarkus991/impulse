import { describe, expect, it } from "@jest/globals";
import { pillLines } from "../PillTitle";

describe("pillLines", () => {
  it("puts each word on its own line, so a line can only break inside a word if it's too wide", () => {
    expect(pillLines("main stretch")).toEqual({ text: "main\nstretch", lines: 2 });
  });
  it("keeps a one-word title on one line", () => {
    expect(pillLines("handstand")).toEqual({ text: "handstand", lines: 1 });
  });
  it("squeezes extra spaces", () => {
    expect(pillLines("  Push   day ")).toEqual({ text: "Push\nday", lines: 2 });
  });
  it("keeps a short word or mark with the word after it", () => {
    expect(pillLines("✈ Tallinn trip")).toEqual({ text: "✈ Tallinn\ntrip", lines: 2 });
    expect(pillLines("5 km run")).toEqual({ text: "5 km\nrun", lines: 2 });
  });
  it("leaves a short last word on its own line", () => {
    expect(pillLines("Leg day B")).toEqual({ text: "Leg\nday\nB", lines: 3 });
  });
});
