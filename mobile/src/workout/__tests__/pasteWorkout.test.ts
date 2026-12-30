import { describe, expect, it } from "@jest/globals";
import { amountLabel, matchExercise, parsePastedWorkout } from "../pasteWorkout";

const ex = (id: string, name: string, archived = false) => ({ id, name, archived });
const library = [
  ex("deadbug", "Dead Bug"),
  ex("deadbughold", "Dead Bug Hold"),
  ex("prone", "Prone press-up"),
  ex("taps", "Plank shoulder tap"),
  ex("side", "Side plank"),
  ex("pushside", "Push Up to Side Plank"),
  ex("bridge", "Glute bridge"),
  ex("slbridge", "Single Leg Glute Bridge"),
  ex("pushup", "Push-up"),
  ex("gone", "Cobra", true),
];

describe("parsePastedWorkout", () => {
  it("reads the Instagram list: names, reps or seconds, and each side", () => {
    const text = [
      "1. Bent knee Dead bug 10 reps each leg",
      "2. Prone Press Ups 10 reps",
      "3. Shoulder taps 10 reps each arm",
      "4. Side plank each side 30 seconds",
      "5. Glute Bridge 10 reps",
    ].join("\n");
    expect(parsePastedWorkout(text)).toEqual([
      {
        line: 1,
        name: "Bent knee Dead bug",
        sets: null,
        unit: "reps",
        min: 10,
        max: 10,
        perSide: true,
      },
      {
        line: 2,
        name: "Prone Press Ups",
        sets: null,
        unit: "reps",
        min: 10,
        max: 10,
        perSide: false,
      },
      { line: 3, name: "Shoulder taps", sets: null, unit: "reps", min: 10, max: 10, perSide: true },
      { line: 4, name: "Side plank", sets: null, unit: "seconds", min: 30, max: 30, perSide: true },
      { line: 5, name: "Glute Bridge", sets: null, unit: "reps", min: 10, max: 10, perSide: false },
    ]);
  });

  it("reads sets, ranges, minutes and bullet marks", () => {
    const rows = parsePastedWorkout(
      ["- Push-ups 3x8-12", "• Plank 1 min", "Squats: 3 sets of 15", "Lunges 12/leg"].join("\n")
    );
    expect(rows.map(r => [r.name, r.sets, r.unit, r.min, r.max, r.perSide])).toEqual([
      ["Push-ups", 3, "reps", 8, 12, false],
      ["Plank", null, "seconds", 60, 60, false],
      ["Squats", 3, "reps", 15, 15, false],
      ["Lunges", null, "reps", 12, 12, true],
    ]);
  });

  it("keeps a line with no amount, and skips blank lines and headings", () => {
    const rows = parsePastedWorkout("Core workout 🔥\n\nDead bug\n  \nSide plank 30s");
    expect(rows.map(r => [r.name, r.unit, r.min])).toEqual([
      ["Core workout", null, null],
      ["Dead bug", null, null],
      ["Side plank", "seconds", 30],
    ]);
  });
});

describe("matchExercise", () => {
  const match = (name: string) => matchExercise(name, library)?.id ?? null;

  it("matches the Instagram names to the library", () => {
    expect(match("Bent knee Dead bug")).toBe("deadbug");
    expect(match("Prone Press Ups")).toBe("prone");
    expect(match("Shoulder taps")).toBe("taps");
    expect(match("Side plank")).toBe("side");
    expect(match("Glute Bridge")).toBe("bridge");
  });

  it("ignores case, hyphens and plurals", () => {
    expect(match("push ups")).toBe("pushup");
    expect(match("PUSHUPS")).toBe("pushup");
  });

  it("finds nothing for an unknown name, a heading or an archived exercise", () => {
    expect(match("Burpee broad jump")).toBeNull();
    expect(match("Core workout")).toBeNull();
    expect(match("Cobra")).toBeNull();
  });
});

describe("amountLabel", () => {
  const row = { sets: null, unit: null, min: null, max: null, perSide: false } as const;
  it("says the sets, the amount and each side", () => {
    expect(amountLabel({ ...row, sets: 3, unit: "reps", min: 8, max: 12 })).toBe("3 × 8–12 reps");
    expect(amountLabel({ ...row, unit: "seconds", min: 30, max: 30, perSide: true })).toBe(
      "30 s · each side"
    );
    expect(amountLabel(row)).toBeNull();
  });
});
