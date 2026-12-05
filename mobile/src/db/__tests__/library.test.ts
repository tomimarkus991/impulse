import { describe, expect, it } from "@jest/globals";
import { isCalisthenics, isWarmup } from "../seed/library";
import seed from "../seed/exercises.json";

const id = (name: string) => seed.find(e => e.name === name)!.id;

describe("isCalisthenics", () => {
  it("marks bodyweight skills from the log, Gornation's lists and the ladders", () => {
    for (const name of [
      "Australian pull-up",
      "Planche",
      "Pistol squat",
      "Toes to bar",
      "Wall handstand",
      "Reverse deadlift",
    ])
      expect([name, isCalisthenics(id(name))]).toEqual([name, true]);
  });

  it("leaves out weighted gym versions and exercises made in the app", () => {
    for (const name of ["Hip thrust", "Squat", "Running", "Band row"])
      expect([name, isCalisthenics(id(name))]).toEqual([name, false]);
    expect(isCalisthenics("made-in-the-app")).toBe(false);
  });
});

describe("isWarmup", () => {
  it("marks the warm-up exercises, old and new", () => {
    for (const name of ["Arm Circles", "Jumping jacks", "Scapular pull-up", "Cossack squat"])
      expect([name, isWarmup(id(name))]).toEqual([name, true]);
  });

  it("leaves out working sets and exercises made in the app", () => {
    for (const name of ["Pull-up", "Squat"])
      expect([name, isWarmup(id(name))]).toEqual([name, false]);
    expect(isWarmup("made-in-the-app")).toBe(false);
  });
});

describe("progression ladders", () => {
  const ids = new Set(seed.map(e => e.id));
  const links = seed.flatMap(e =>
    "progressions" in e && e.progressions
      ? (e.progressions as { of: string; step: number }[]).map(p => ({ from: e.id, ...p }))
      : []
  );

  it("point at library exercises, never at themselves", () => {
    for (const l of links) {
      expect(ids.has(l.of)).toBe(true);
      expect(l.of).not.toBe(l.from);
    }
  });

  it("number each ladder's steps 1, 2, 3… with no gaps or repeats", () => {
    const byGoal = new Map<string, number[]>();
    for (const l of links) byGoal.set(l.of, [...(byGoal.get(l.of) ?? []), l.step]);
    for (const steps of byGoal.values())
      expect([...steps].sort((a, b) => a - b)).toEqual(steps.map((_, i) => i + 1));
  });

  it("put Elevated pistol squat in the middle of the pistol ladder, below the negatives", () => {
    const step = (name: string) =>
      links.find(l => l.from === id(name) && l.of === id("Pistol squat"))!.step;
    expect(step("Box pistol squat")).toBeLessThan(step("Elevated pistol squat"));
    expect(step("Elevated pistol squat")).toBeLessThan(step("Pistol squat negative"));
  });

  it("no longer lists Handstand Push-Ups, merged into Freestanding HSPU by migration 0026", () => {
    expect(ids.has("f133b91c-1429-5981-b22b-8fa9295ac1b4")).toBe(false);
  });
});

describe("Reverse deadlift", () => {
  const plain = seed.find(e => e.name === "Reverse deadlift")!;
  const rings = seed.find(e => e.name === "Reverse deadlift on rings")!;

  it("matches the rings version's pattern, muscles and kind, with how-to steps on both", () => {
    for (const key of ["pattern", "kind", "loadStyle", "perSide", "areas", "muscles"] as const)
      expect([key, plain[key]]).toEqual([key, rings[key]]);
    expect(plain.instructions.length).toBeGreaterThanOrEqual(3);
    expect(rings.instructions.length).toBeGreaterThanOrEqual(3);
  });

  it("comes in a new batch so phones that have the app receive it", () => {
    expect(plain.batch).toBe(Math.max(...seed.filter(e => e !== plain).map(e => e.batch)) + 1);
  });
});
