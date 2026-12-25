import { describe, expect, it } from "@jest/globals";
import { doneSections, sectionSummary, type FoldExercise } from "../sectionFold";

const set = (seconds = 0, extra: { warmup?: boolean; skipped?: boolean } = {}) => ({
  warmup: false,
  seconds,
  ...extra,
});
const ex = (sets: FoldExercise["sets"], status = "planned", rowSeconds = 30): FoldExercise => ({
  status,
  sets,
  rowSeconds,
});

describe("doneSections", () => {
  it("holds a section once no card in it is open", () => {
    const done = doneSections([
      { section: "warmup", state: "done" },
      { section: "warmup", state: "skipped" },
      { section: "main", state: "done" },
      { section: "main", state: "open" },
    ]);
    expect([...done]).toEqual(["warmup"]);
  });

  it("leaves out sections with no cards", () => {
    expect(doneSections([]).size).toBe(0);
  });

  it("drops a section again when a card in it opens (an undo or an added exercise)", () => {
    const cards = [{ section: "accessory", state: "done" }];
    expect(doneSections(cards).has("accessory")).toBe(true);
    expect(doneSections([...cards, { section: "accessory", state: "open" }]).has("accessory")).toBe(
      false
    );
  });
});

describe("sectionSummary", () => {
  it("counts Main's exercises and done work sets", () => {
    const summary = sectionSummary("main", [
      ex([set(), set(), set()]),
      ex([set(0, { warmup: true }), set(), set(), set()]),
      ex([set(), set(), set(0, { skipped: true }), set()]),
    ]);
    expect(summary).toBe("3 exercises · 9 sets");
  });

  it("uses the singular for one", () => {
    expect(sectionSummary("accessory", [ex([set()])])).toBe("1 exercise · 1 set");
  });

  it("leaves skipped exercises out", () => {
    expect(sectionSummary("main", [ex([set(), set()]), ex([], "skipped")])).toBe(
      "1 exercise · 2 sets"
    );
  });

  it("adds Warm-up's drill seconds into minutes", () => {
    // 4 drills: 2 × 45 s, 60 s, 3 × 40 s, and 2 sets logged as reps at 75 s a row
    const summary = sectionSummary("warmup", [
      ex([set(45), set(45)]),
      ex([set(60)]),
      ex([set(40), set(40), set(40)]),
      ex([set(), set()], "planned", 75),
    ]);
    // 90 + 60 + 120 + 150 = 420 s
    expect(summary).toBe("4 drills · 7 min");
  });

  it("shows at least a minute", () => {
    expect(sectionSummary("warmup", [ex([set(10)])])).toBe("1 drill · 1 min");
  });

  it("says when everything was skipped", () => {
    expect(sectionSummary("warmup", [ex([], "skipped")])).toBe("All skipped");
  });
});
