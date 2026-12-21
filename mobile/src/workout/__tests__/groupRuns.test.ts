import { describe, expect, it } from "@jest/globals";
import { groupRuns } from "../groupRuns";

const card = (id: string, section = "accessory") => [{ id, section }];
const physio = { id: "g1", name: "Physio" };
const core = { id: "g2", name: "Core" };

describe("groupRuns", () => {
  it("frames a run of cards with one group, first to last", () => {
    const groups: Record<string, typeof physio> = { b: physio, c: physio, d: physio };
    const runs = groupRuns([card("a"), card("b"), card("c"), card("d")], id => groups[id]);
    expect(runs.get("a")).toBeUndefined();
    expect(runs.get("b")).toEqual({ name: "Physio", first: true, last: false, count: 3 });
    expect(runs.get("c")).toMatchObject({ name: "Physio", first: false, last: false });
    expect(runs.get("d")).toMatchObject({ name: "Physio", first: false, last: true });
  });

  it("gives a lone group card a whole frame", () => {
    const runs = groupRuns([card("a")], () => physio);
    expect(runs.get("a")).toEqual({ name: "Physio", first: true, last: true, count: 1 });
  });

  it("splits a run that a plain card breaks", () => {
    const groups: Record<string, typeof physio> = { a: physio, c: physio };
    const runs = groupRuns([card("a"), card("b"), card("c")], id => groups[id]);
    expect(runs.get("a")).toEqual({ name: "Physio", first: true, last: true, count: 1 });
    expect(runs.get("c")).toEqual({ name: "Physio", first: true, last: true, count: 1 });
  });

  it("splits at a section or a different group", () => {
    const groups: Record<string, typeof physio> = { a: physio, b: physio, c: core };
    const runs = groupRuns([card("a", "main"), card("b"), card("c")], id => groups[id]);
    expect(runs.get("a")).toMatchObject({ first: true, last: true });
    expect(runs.get("b")).toMatchObject({ first: true, last: true });
    expect(runs.get("c")).toEqual({ name: "Core", first: true, last: true, count: 1 });
  });

  it("counts a superset card's members", () => {
    const runs = groupRuns(
      [
        [
          { id: "a", section: "main" },
          { id: "b", section: "main" },
        ],
      ],
      id => (id === "a" ? physio : undefined)
    );
    expect(runs.get("a")).toEqual({ name: "Physio", first: true, last: true, count: 2 });
  });
});
