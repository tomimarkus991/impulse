import { describe, expect, it } from "@jest/globals";
import library from "../exercises.json";
import { buildCatalogue } from "../../../achievements/catalogue";
import type { SelectExercise } from "../../types";

type Row = {
  id: string;
  name: string;
  level: string | null;
  progressions?: { of: string; step: number }[] | null;
};
const rows = library as unknown as Row[];
const ORDER = ["beginner", "intermediate", "advanced", "expert", "elite"];
const rank = (id: string) => ORDER.indexOf(rows.find(r => r.id === id)!.level!);

describe("library levels", () => {
  it("gives every exercise a level", () => {
    expect(rows.filter(r => !ORDER.includes(r.level ?? "")).map(r => r.name)).toEqual([]);
  });
  it("never gets easier along a ladder, and no step is above its goal", () => {
    const ladders = new Map<string, { step: number; id: string }[]>();
    for (const r of rows)
      for (const p of r.progressions ?? [])
        ladders.set(p.of, [...(ladders.get(p.of) ?? []), { step: p.step, id: r.id }]);
    const bad: string[] = [];
    for (const [goal, steps] of ladders) {
      const ids = [...steps.sort((a, b) => a.step - b.step).map(s => s.id), goal];
      ids.slice(1).forEach((id, i) => {
        if (rank(ids[i]) > rank(id))
          bad.push(`${rows.find(r => r.id === goal)!.name}: ${ids[i]} > ${id}`);
      });
    }
    expect(bad).toEqual([]);
  });
  it("makes 83 skill badges from the library", () => {
    const exercises = rows.map(
      r => ({ ...r, archived: false, progressions: null, level: null }) as unknown as SelectExercise
    );
    expect(buildCatalogue(exercises).filter(b => b.kind === "skill")).toHaveLength(83);
  });
});
