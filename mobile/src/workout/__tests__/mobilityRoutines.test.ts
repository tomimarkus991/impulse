import { describe, expect, it } from "@jest/globals";
import exercises from "../../db/seed/exercises.json";
import {
  findMobilityPreset,
  isMobilityPreset,
  MOBILITY_ROUTINES,
  mobilityMinutes,
  mobilityRows,
  mobilityTarget,
  mobilityTitle,
} from "../mobilityRoutines";

const library = new Map(
  (exercises as { id: string; kind: string; perSide: boolean }[]).map(e => [e.id, e])
);
const kindOf = (id: string) => library.get(id);

describe("MOBILITY_ROUTINES", () => {
  it("uses only library exercises, no drill twice in one routine", () => {
    for (const r of MOBILITY_ROUTINES) {
      for (const d of r.drills) expect(library.has(d.exerciseId)).toBe(true);
      expect(new Set(r.drills.map(d => d.exerciseId)).size).toBe(r.drills.length);
    }
  });

  it("lasts about as long as its card says: 5 to 16 min", () => {
    const minutes = Object.fromEntries(
      MOBILITY_ROUTINES.map(r => [r.key, mobilityMinutes(r, kindOf)])
    );
    expect(minutes).toEqual({
      hips: 10,
      shoulders: 10,
      spine: 9,
      hamstrings: 10,
      wrists: 5,
      full: 16,
    });
  });

  it("counts a per-side drill's switch: 5 s to set up the pigeon again, 1 s for hip circles", () => {
    const PIGEON = "8d7aea6f-1d09-45f2-9d00-c78c2f457dcb";
    const HIP_CIRCLES = "07992995-01bf-5139-ba84-483b93b4e842";
    // 2 × (2 × 60 s + 10 s + switch): 270 s rounds to 5 min with pigeons, 262 s to 4 min
    const twice = (exerciseId: string) => ({
      drills: [
        { exerciseId, seconds: 60 },
        { exerciseId, seconds: 60 },
      ],
    });
    expect(mobilityMinutes(twice(PIGEON), kindOf)).toBe(5);
    expect(mobilityMinutes(twice(HIP_CIRCLES), kindOf)).toBe(4);
  });
});

describe("mobilityRows", () => {
  const hips = MOBILITY_ROUTINES.find(r => r.key === "hips")!;

  it("makes timed Main rows, one set each, seconds covering both sides", () => {
    const rows = mobilityRows(hips, 7, kindOf);
    expect(rows).toHaveLength(hips.drills.length);
    expect(
      rows.every(r => r.timed && r.section === "main" && r.sets === 1 && r.presetId === 7)
    ).toBe(true);
    expect(rows.map(r => r.position)).toEqual(rows.map((_, i) => i));
    // Couch stretch: 60 s each side
    expect(rows[1]).toMatchObject({ targetMin: 120, targetMax: 120 });
    // Cat-cow: a rep exercise, played for seconds
    expect(rows[0]).toMatchObject({ targetMin: 30, targetMax: 30 });
  });

  it("leaves out a drill missing from the library", () => {
    const rows = mobilityRows(hips, 7, id =>
      id === hips.drills[0].exerciseId ? undefined : kindOf(id)
    );
    expect(rows).toHaveLength(hips.drills.length - 1);
    expect(rows[0].position).toBe(0);
  });
});

describe("mobilityTarget", () => {
  it("shows seconds only, each side when per side", () => {
    expect(mobilityTarget({ exerciseId: "x", seconds: 25 })).toBe("25 s");
    expect(mobilityTarget({ exerciseId: "x", seconds: 30 }, true)).toBe("30 s each side");
  });
});

describe("isMobilityPreset", () => {
  it("knows a routine Play made by its title", () => {
    expect(isMobilityPreset({ title: "Hips mobility" })).toBe(true);
    expect(isMobilityPreset({ title: "Push day" })).toBe(false);
    expect(isMobilityPreset(undefined)).toBe(false);
  });
});

describe("findMobilityPreset", () => {
  const hips = MOBILITY_ROUTINES[0];

  it("finds the routine an earlier Play made, not an archived or renamed one", () => {
    expect(mobilityTitle(hips)).toBe("Hips mobility");
    const presets = [
      { id: 1, title: "Hips mobility", archived: true },
      { id: 2, title: "My hips", archived: false },
      { id: 3, title: "Hips mobility", archived: false },
    ];
    expect(findMobilityPreset(presets, hips)?.id).toBe(3);
    expect(findMobilityPreset(presets.slice(0, 2), hips)).toBeUndefined();
  });
});
