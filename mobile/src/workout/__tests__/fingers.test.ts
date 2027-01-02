import { describe, expect, it } from "@jest/globals";
import type { SelectPain } from "../../db/types";
import { entriesFromRows, injuredDigits, painRows, parseDigits, type PainEntry } from "../pain";
import { isPainLit, painSpotLabel, togglePainSpot, type PainSpot } from "../setTags";

const row = (over: Partial<SelectPain>): SelectPain => ({
  id: "a",
  date: "2027-01-02",
  kind: "joint",
  part: "fingers",
  side: "right",
  score: 4,
  setId: null,
  workoutId: null,
  note: null,
  reason: null,
  workoutExerciseId: null,
  logId: null,
  digits: null,
  ...over,
});

const fingers = (side: "left" | "right" | null, over: Partial<PainEntry> = {}): PainEntry =>
  ({ kind: "joint", part: "fingers", side, score: 3, ...over }) as PainEntry;

const toggle = (pain: PainEntry[], pick: Parameters<typeof togglePainSpot>[1]) =>
  togglePainSpot({ tags: ["pain"], pain }, pick).pain;

describe("painSpotLabel with fingers", () => {
  it("names the picked fingers, or the whole hand for all five or none", () => {
    expect(painSpotLabel(fingers("right", { digits: ["thumb"] } as Partial<PainEntry>))).toBe(
      "right thumb"
    );
    expect(
      painSpotLabel(fingers("left", { digits: ["middle", "index"] } as Partial<PainEntry>))
    ).toBe("left index and middle");
    expect(
      painSpotLabel(fingers("left", { digits: ["index", "middle", "ring"] } as Partial<PainEntry>))
    ).toBe("left index, middle and ring");
    expect(
      painSpotLabel(
        fingers("right", {
          digits: ["thumb", "index", "middle", "ring", "little"],
        } as Partial<PainEntry>)
      )
    ).toBe("right fingers");
    expect(painSpotLabel(fingers("right"))).toBe("right fingers");
  });

  it("reads a raw row's JSON text as the whole hand", () => {
    const raw = { kind: "joint", part: "fingers", side: "left", digits: '["thumb"]' };
    expect(painSpotLabel(raw as unknown as PainSpot)).toBe("left fingers");
  });
});

describe("togglePainSpot with finger picks", () => {
  it("adds a hand's fingers at the default score", () => {
    expect(toggle([], [{ side: "right", digits: ["ring", "thumb"] }])).toEqual([
      fingers("right", { digits: ["thumb", "ring"] } as Partial<PainEntry>),
    ]);
  });

  it("stores all five as the whole hand, with no digits", () => {
    const [spot] = toggle(
      [],
      [{ side: "left", digits: ["thumb", "index", "middle", "ring", "little"] }]
    );
    expect(spot).toEqual(fingers("left"));
    expect("digits" in spot).toBe(false);
  });

  it("changes a hand's fingers and keeps its score", () => {
    const had = [fingers("right", { score: 7, digits: ["thumb"] } as Partial<PainEntry>)];
    expect(toggle(had, [{ side: "right", digits: ["index"] }])).toEqual([
      fingers("right", { score: 7, digits: ["index"] } as Partial<PainEntry>),
    ]);
  });

  it("clears a hand picked with no fingers and leaves the other hand", () => {
    const had = [fingers("left"), fingers("right")];
    expect(toggle(had, [{ side: "left", digits: [] }])).toEqual([fingers("right")]);
  });

  it("splits fingers picked with no side, keeping the other hand", () => {
    const had = [fingers(null, { score: 5 })];
    expect(toggle(had, [{ side: "left", digits: ["thumb"] }])).toEqual([
      fingers("right", { score: 5 }),
      fingers("left", { score: 5, digits: ["thumb"] } as Partial<PainEntry>),
    ]);
  });

  it("applies both hands at once", () => {
    expect(
      toggle(
        [],
        [
          { side: "left", digits: ["thumb"] },
          { side: "right", digits: ["little"] },
        ]
      )
    ).toEqual([
      fingers("left", { digits: ["thumb"] } as Partial<PainEntry>),
      fingers("right", { digits: ["little"] } as Partial<PainEntry>),
    ]);
  });

  it("still lights the hand on the body map", () => {
    const pain = toggle([], [{ side: "right", digits: ["thumb"] }]);
    expect(isPainLit(pain, { kind: "joint", part: "fingers", side: "right" })).toBe(true);
    expect(isPainLit(pain, { kind: "joint", part: "fingers", side: "left" })).toBe(false);
  });
});

describe("digits column", () => {
  it("stores picked fingers as JSON and the whole hand as null", () => {
    const [some, all, elbow] = painRows(
      [
        fingers("right", { digits: ["thumb", "index"] } as Partial<PainEntry>),
        fingers("left"),
        { kind: "joint", part: "elbow", side: "left", score: 3 },
      ],
      { date: "2027-01-02" },
      () => "x"
    );
    expect(some.part).toBe("fingers");
    expect(some.digits).toBe('["thumb","index"]');
    expect(all.digits).toBeNull();
    expect(elbow.digits).toBeNull();
  });

  it("reads rows back with their fingers", () => {
    expect(entriesFromRows([row({ digits: '["index","thumb"]' }), row({ side: "left" })])).toEqual([
      fingers("right", { score: 4, digits: ["thumb", "index"] } as Partial<PainEntry>),
      fingers("left", { score: 4 }),
    ]);
  });

  it("reads unknown, broken or all-five text as all fingers", () => {
    expect(parseDigits(null)).toBeNull();
    expect(parseDigits("not json")).toBeNull();
    expect(parseDigits('{"thumb":1}')).toBeNull();
    expect(parseDigits('["toe"]')).toBeNull();
    expect(parseDigits('["thumb","index","middle","ring","little"]')).toBeNull();
    expect(parseDigits('["ring","toe","ring"]')).toEqual(["ring"]);
  });
});

describe("injuredDigits", () => {
  const date = "2027-01-02";

  it("lists the fingers that hurt that day per hand", () => {
    expect(
      injuredDigits(
        [
          row({ digits: '["thumb"]' }),
          row({ digits: '["index","thumb"]', id: "b" }),
          row({ side: "left", digits: '["little"]' }),
        ],
        date
      )
    ).toEqual({ left: ["little"], right: ["thumb", "index"] });
  });

  it("counts a row without digits as all five, and one without a side as both hands", () => {
    expect(injuredDigits([row({ side: null, digits: null })], date)).toEqual({
      left: ["thumb", "index", "middle", "ring", "little"],
      right: ["thumb", "index", "middle", "ring", "little"],
    });
  });

  it("counts protected fingers but not other days, other parts, feels off or massage", () => {
    expect(
      injuredDigits(
        [
          row({ reason: "protect", score: 0, digits: '["thumb"]' }),
          row({ date: "2027-01-01", side: "left", digits: '["ring"]' }),
          row({ part: "wrist", side: "left" }),
          row({ reason: "off", score: 0, side: "left" }),
          row({ reason: "massage", score: 0, side: "left" }),
          row({ score: 0, side: "left" }),
        ],
        date
      )
    ).toEqual({ left: [], right: ["thumb"] });
  });
});
