import { describe, expect, it } from "@jest/globals";
import {
  easeCopy,
  easeDefaults,
  easeOffFor,
  extraRestSec,
  extraRestText,
  joinNames,
  lighterKg,
  lighterPlan,
  lighterReps,
  mildSetPain,
  moveAfterOthers,
  spotOthers,
  easierText,
  type EaseItem,
  type SpotRow,
} from "../easeOff";
import type { PainEntry } from "../pain";
import type { SetDraft } from "../types";

const head = (score: number) => ({ kind: "joint", part: "head", side: null, score }) as PainEntry;
const wrist = (score: number) =>
  ({ kind: "joint", part: "wrist", side: "left", score }) as PainEntry;

const item = (
  id: string,
  position: number,
  setsLeft = 3,
  extra: Partial<EaseItem> = {}
): EaseItem => ({
  id,
  name: id,
  section: "main",
  position,
  supersetGroup: null,
  setsLeft,
  restSec: 90,
  ...extra,
});

const row = (
  reps: number | null,
  loadKg: number | null = null,
  bands: string[] = []
): SetDraft => ({
  warmup: false,
  segments: [
    {
      kind: "full",
      side: "both",
      reps,
      seconds: reps == null ? 30 : null,
      loadKg,
      bands: bands.map(id => ({ equipmentId: id, wraps: 1 as const })),
    },
  ],
});

describe("mildSetPain", () => {
  it("1–6 on a set counts; 0 (no score) and 7+ don't", () => {
    const found = mildSetPain([
      { id: "we1", sets: [{ id: "s1", pain: [head(4), wrist(7), wrist(0)] }] },
    ]);
    expect(found.map(f => [f.weId, f.entry.part, f.entry.score])).toEqual([["we1", "head", 4]]);
  });
});

describe("by score", () => {
  it("1–3 ticks only Rest longer; 4–6 ticks all three", () => {
    expect(easeDefaults(3)).toEqual({ rest: true, move: false, lighter: false });
    expect(easeDefaults(4)).toEqual({ rest: true, move: true, lighter: true });
  });
  it("+60 s at 1–3, +2 min at 4–6", () => {
    expect(extraRestSec(1)).toBe(60);
    expect(extraRestSec(6)).toBe(120);
    expect(extraRestText(60)).toBe("+60 s");
    expect(extraRestText(120)).toBe("+2 min");
  });
  it("reps: 75% at 1–3, 60% at 4–6, rounded, at least 1", () => {
    expect(lighterReps(8, 2)).toBe(6);
    expect(lighterReps(8, 5)).toBe(5);
    expect(lighterReps(1, 6)).toBe(1);
  });
  it("kg: 10% or 20% off, to the load step, at least one step lighter", () => {
    expect(lighterKg(11, 5, null)).toBe(9);
    expect(lighterKg(15, 2, null)).toBe(13.5);
    expect(lighterKg(20, 5, 2.5)).toBe(15);
    expect(lighterKg(2, 2, 1)).toBe(1);
    expect(lighterKg(0.5, 6, 1)).toBe(0);
  });
});

describe("easeCopy", () => {
  it("a headache gets its own words; other spots neutral ones", () => {
    expect(easeCopy(head(2))).toBe("Mild headache. More rest between sets usually settles it.");
    expect(easeCopy(head(5))).toMatch(/^Upside-down work is pushing the headache/);
    expect(easeCopy(wrist(5))).not.toMatch(/headache/);
  });
});

describe("joinNames", () => {
  it("lists two or three, then counts the rest", () => {
    expect(joinNames(["A"])).toBe("A");
    expect(joinNames(["A", "B"])).toBe("A and B");
    expect(joinNames(["A", "B", "C"])).toBe("A, B and C");
    expect(joinNames(["A", "B", "C", "D"])).toBe("A, B and 2 more");
  });
});

describe("moveAfterOthers", () => {
  it("goes after the later exercises with sets left, done ones and other sections aside", () => {
    const items = [
      item("done", 0, 0),
      item("hspu", 1),
      item("dip", 2),
      item("row", 3),
      item("finished", 4, 0),
      item("stretch", 0, 2, { section: "cooldown" }),
    ];
    const m = moveAfterOthers(items, "hspu")!;
    expect(m.names).toEqual(["dip", "row"]);
    expect(m.changes.map(c => [c.id, c.position])).toEqual([
      ["dip", 1],
      ["row", 2],
      ["hspu", 3],
    ]);
  });
  it("a superset moves as one card, named with +", () => {
    const items = [
      item("hspu", 0),
      item("dip", 1, 3, { supersetGroup: "A" }),
      item("row", 2, 3, { supersetGroup: "A" }),
    ];
    expect(moveAfterOthers(items, "hspu")!.names).toEqual(["dip + row"]);
  });
  it("null when nothing is left after it", () => {
    expect(moveAfterOthers([item("dip", 0), item("hspu", 1), item("x", 2, 0)], "hspu")).toBeNull();
  });
});

describe("lighterPlan", () => {
  const base = { score: 5, lastReps: 8, targetMin: 8, targetMax: 12, loadStepKg: null };
  it("reps-only rows aim lower than the goal", () => {
    const p = lighterPlan({ ...base, open: [{ index: 1, draft: row(10) }] })!;
    expect(p.text).toBe("Aim for 5 reps, not 8–12");
    expect(p.rows[0].draft.segments[0].reps).toBe(5);
    expect(p.rows[0].index).toBe(1);
  });
  it("rows with kg take the cut off it", () => {
    const p = lighterPlan({ ...base, open: [{ index: 2, draft: row(5, 11) }] })!;
    expect(p.text).toBe("−20%: 9 kg");
    expect(p.rows[0].draft.segments[0].loadKg).toBe(9);
  });
  it("nothing for timed or band rows", () => {
    expect(lighterPlan({ ...base, open: [{ index: 0, draft: row(null) }] })).toBeNull();
    expect(lighterPlan({ ...base, open: [{ index: 0, draft: row(8, null, ["b"]) }] })).toBeNull();
    expect(lighterPlan({ ...base, open: [] })).toBeNull();
  });
});

describe("easeOffFor", () => {
  const open = [{ index: 1, draft: row(8) }];
  const lighter = { open, lastReps: 8, targetMin: 8, targetMax: 12, loadStepKg: null };
  const items = [item("hspu", 0), item("dip", 1)];
  it("adds the score's rest to the exercise's own, and offers all three", () => {
    const e = easeOffFor({ weId: "hspu", entry: head(5) }, items, lighter)!;
    expect(e.rest).toEqual({
      holders: [{ holderId: "hspu", restSec: 210, forWeId: "hspu" }],
      extraSec: 120,
    });
    expect(e.move!.text).toBe("Move hspu after dip");
    expect(e.lighter!.text).toBe("Aim for 5 reps, not 8–12");
    expect(e.defaults).toEqual(easeDefaults(5));
  });
  it("a superset's rest is kept on its last member", () => {
    const e = easeOffFor(
      { weId: "a", entry: wrist(2) },
      [
        item("a", 0, 3, { supersetGroup: "A" }),
        item("b", 1, 3, { supersetGroup: "A", restSec: null }),
      ],
      lighter
    )!;
    expect(e.rest).toEqual({
      holders: [{ holderId: "b", restSec: 240, forWeId: "a" }],
      extraSec: 60,
    });
    expect(e.move).toBeNull();
  });
  it("no sheet once the exercise has no sets left and nothing else loads the spot", () => {
    expect(easeOffFor({ weId: "dip", entry: wrist(3) }, [item("dip", 0, 0)], lighter)).toBeNull();
  });
  it("with no sets left, offers the others and resting longer between theirs", () => {
    const other = { weId: "curl", exerciseId: "x-curl", name: "Curl", sets: 3, easier: null };
    const e = easeOffFor(
      { weId: "dip", entry: wrist(5) },
      [item("dip", 0, 0), item("curl", 1)],
      lighter,
      [other]
    )!;
    expect(e.others).toEqual([other]);
    expect(e.rest).toEqual({
      holders: [{ holderId: "curl", restSec: 210, forWeId: "curl" }],
      extraSec: 120,
    });
    expect(e.move).toBeNull();
    expect(e.lighter).toBeNull();
  });
});

describe("spotOthers", () => {
  const r = (weId: string, extra: Partial<SpotRow> = {}): SpotRow => ({
    weId,
    exerciseId: `x-${weId}`,
    name: weId,
    section: "main",
    status: "planned",
    regions: ["lower_back"],
    started: false,
    setsLeft: 3,
    ...extra,
  });
  const spot = { kind: "muscle", part: "lower_back" };
  it("lists the exercises still to do that load the spot, each once", () => {
    const rows = [
      r("pistol", { started: true, setsLeft: 0 }),
      r("hyper"),
      r("jeff", { section: "accessory" }),
      r("jeff2", { exerciseId: "x-jeff" }),
      r("curl", { regions: ["biceps"] }),
      r("cat", { section: "warmup" }),
      r("skipped", { status: "skipped" }),
      r("done", { setsLeft: 0 }),
    ];
    expect(spotOthers(spot, "pistol", rows).map(x => x.weId)).toEqual(["hyper", "jeff"]);
  });
  it("leaves out one started elsewhere and the sore exercise's other cards", () => {
    const rows = [
      r("pistol"),
      r("pistol2", { exerciseId: "x-pistol" }),
      r("hyper", { started: true }),
      r("hyper2", { exerciseId: "x-hyper" }),
    ];
    expect(spotOthers(spot, "pistol", rows)).toEqual([]);
  });
});

describe("easierText", () => {
  it("names the easier step, else 60% of the sets", () => {
    const o = { weId: "a", exerciseId: "x", name: "Pistol squat", sets: 3, easier: null };
    expect(easierText(o)).toBe("3 sets at 60%");
    expect(easierText({ ...o, sets: 1 })).toBe("1 set at 60%");
    expect(easierText({ ...o, easier: { id: "n", name: "Pistol negative" } })).toBe(
      "Pistol negative instead"
    );
  });
});
