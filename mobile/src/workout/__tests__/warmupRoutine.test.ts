import { describe, expect, it } from "@jest/globals";
import seed from "../../db/seed/exercises.json";
import { isWarmup } from "../../db/seed/library";
import { isWarmupName, WARMUP_COLOR, WARMUP_ROUTINE, warmupTemplateRows } from "../warmupRoutine";

describe("warmupRoutine", () => {
  it("only uses library exercises tagged for warm-up", () => {
    const ids = new Set(seed.map(e => e.id));
    for (const { exerciseId } of WARMUP_ROUTINE) {
      expect(ids.has(exerciseId)).toBe(true);
      expect(isWarmup(exerciseId)).toBe(true);
    }
  });

  it("builds one Warm-up set per exercise, in order, with no rest", () => {
    let n = 0;
    const rows = warmupTemplateRows(7, () => `id${n++}`);
    expect(rows).toHaveLength(WARMUP_ROUTINE.length);
    expect(rows[0]).toEqual({
      id: "id0",
      presetId: 7,
      exerciseId: WARMUP_ROUTINE[0].exerciseId,
      position: 0,
      section: "warmup",
      supersetGroup: null,
      sets: 1,
      targetMin: 60,
      targetMax: 60,
      restSec: null,
      note: null,
      loadKg: null,
      setLoadsKg: null,
      bands: null,
    });
    expect(rows.map(r => r.position)).toEqual(WARMUP_ROUTINE.map((_, i) => i));
  });

  it("matches the rows migration 0025 adds to phones that already had presets", () => {
    // The app has no Node types; Jest runs from mobile/
    const fs = require("fs") as { readFileSync: (path: string, encoding: "utf8") => string };
    const sql = fs.readFileSync("src/drizzle/0025_warmup_preset.sql", "utf8");
    const rows = [...sql.matchAll(/\('([0-9a-f-]{36})', (\d+), (\d+)\)/g)].map(m => ({
      exerciseId: m[1],
      position: Number(m[2]),
      target: Number(m[3]),
    }));
    expect(rows).toEqual(WARMUP_ROUTINE.map((r, position) => ({ ...r, position })));
    expect(sql).toContain(`'${WARMUP_COLOR}'`);
  });

  it("knows a Warm-up routine by its name", () => {
    expect(["Warm-up", "warmup", " Warm up "].every(isWarmupName)).toBe(true);
    expect(["Warm-up 2", "Push", "Warming up"].some(isWarmupName)).toBe(false);
  });
});
