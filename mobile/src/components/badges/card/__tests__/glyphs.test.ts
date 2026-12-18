import { describe, expect, it } from "@jest/globals";
import { PATTERNS } from "../../../../db/types";
import type { Glyph } from "../../../../achievements/types";
import { GLYPHS } from "../glyphs";

const KEYS: Glyph[] = [...PATTERNS, "workouts", "streaks", "smart"];

describe("GLYPHS", () => {
  it.each(KEYS)("%s has a shape with at least one path", key => {
    expect(GLYPHS[key]?.paths.length).toBeGreaterThan(0);
  });

  it.each(KEYS)("%s stays within the 64×64 grid", key => {
    const numbers = GLYPHS[key].paths.flatMap(d => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number));
    expect(numbers.length).toBeGreaterThan(0);
    for (const n of numbers) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(64);
    }
  });
});
