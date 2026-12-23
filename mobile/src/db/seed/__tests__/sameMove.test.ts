import { describe, expect, it } from "@jest/globals";
import library from "../exercises.json";

/** Library exercises that are one move under different names share a `sameMove` key, so one video serves them all. */
describe("sameMove", () => {
  const groups = new Map<string, string[]>();
  for (const e of library as { name: string; sameMove?: string }[]) {
    if (e.sameMove) groups.set(e.sameMove, [...(groups.get(e.sameMove) ?? []), e.name]);
  }

  it("groups at least two exercises under every key", () => {
    const lonely = [...groups].filter(([, names]) => names.length < 2).map(([key]) => key);
    expect(lonely).toEqual([]);
  });

  it("puts the jumping lunges together", () => {
    expect(groups.get("jumping-lunge")?.sort()).toEqual(["Scissors Jump", "Split Jump", "Split Squats"]);
  });
});
