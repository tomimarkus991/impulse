import { describe, expect, it } from "@jest/globals";
import type {
  SelectEquipment,
  SelectExercise,
  SelectPreset,
  SelectTemplateItem,
} from "../../db/types";
import {
  buildShareSnapshot,
  parseSharePackage,
  planShareImport,
  SHARE_APP,
  SHARE_VERSION,
  ShareError,
} from "../share";

const exercise = (id: string, changes: Partial<SelectExercise> = {}): SelectExercise => ({
  id,
  name: `Exercise ${id}`,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  pattern: "push",
  areas: "[]",
  archived: false,
  image: null,
  video: null,
  muscles: null,
  gluteParts: null,
  equipment: null,
  level: null,
  instructions: null,
  progressions: null,
  loadStepKg: null,
  timeStepSec: null,
  warmups: true,
  warmupExerciseId: null,
  settings: null,
  ...changes,
});

const band = (id: string, changes: Partial<SelectEquipment> = {}): SelectEquipment => ({
  id,
  type: "band",
  name: `Band ${id}`,
  brand: null,
  strength: "medium",
  color: "#ff0000",
  image: "band-medium",
  assistKg: 10,
  assistKgMax: 15,
  position: 0,
  archived: false,
  ...changes,
});

const item = (id: string, changes: Partial<SelectTemplateItem> = {}): SelectTemplateItem => ({
  id,
  presetId: 3,
  exerciseId: "pushup",
  position: 0,
  section: "main",
  supersetGroup: null,
  sets: 3,
  targetMin: 8,
  targetMax: 12,
  restSec: 90,
  note: null,
  loadKg: null,
  setLoadsKg: null,
  bands: null,
  targetChangedAt: null,
  targetHintSeenAt: null,
  stepSeenAt: null,
  timed: false,
  groupId: null,
  groupItemId: null,
  ...changes,
});

const preset: SelectPreset = {
  id: 3,
  title: "Upper A",
  color: "#312e81",
  locked: true,
  pinned: true,
  position: 2,
  archived: false,
  emoji: null,
};

const ids = () => {
  let n = 0;
  return () => `new-${++n}`;
};

const receiver = (changes: Partial<Parameters<typeof planShareImport>[1]> = {}) => ({
  exercises: [] as SelectExercise[],
  equipment: [] as SelectEquipment[],
  presetIds: [] as number[],
  ...changes,
});

/** Sends through JSON, as the API would. */
const send = (...args: Parameters<typeof buildShareSnapshot>) =>
  parseSharePackage(JSON.stringify(buildShareSnapshot(...args)));

describe("buildShareSnapshot", () => {
  it("keeps the preset's title and colour and nothing the receiver decides", () => {
    const pkg = buildShareSnapshot(preset, [], [], []);
    expect(pkg.app).toBe(SHARE_APP);
    expect(pkg.version).toBe(SHARE_VERSION);
    expect(pkg.preset).toEqual({ title: "Upper A", color: "#312e81", emoji: null });
  });

  it("puts items in position order", () => {
    const items = [item("b", { position: 1, exerciseId: "b" }), item("a", { exerciseId: "a" })];
    const pkg = buildShareSnapshot(preset, items, [exercise("a"), exercise("b")], []);
    expect(pkg.items.map(i => i.exerciseId)).toEqual(["a", "b"]);
  });

  it("never sends phone-only photo and video", () => {
    const own = exercise("custom-1", { image: "photo.jpg", video: "clip.mp4" });
    const pkg = buildShareSnapshot(preset, [item("a", { exerciseId: "custom-1" })], [own], []);
    const text = JSON.stringify(pkg);
    expect(text).not.toContain("photo.jpg");
    expect(text).not.toContain("clip.mp4");
    expect(pkg.exercises[0]).not.toHaveProperty("image");
    expect(pkg.exercises[0]).not.toHaveProperty("video");
  });

  it("sends only the exercises the items use", () => {
    const pkg = buildShareSnapshot(
      preset,
      [item("a", { exerciseId: "pushup" })],
      [exercise("pushup"), exercise("squat")],
      []
    );
    expect(pkg.exercises.map(e => e.id)).toEqual(["pushup"]);
  });

  it("replaces band ids with references and describes only the bands used", () => {
    const pkg = buildShareSnapshot(
      preset,
      [item("a", { bands: JSON.stringify([["green-id"], ["green-id", "red-id"]]) })],
      [exercise("pushup")],
      [
        band("green-id", { strength: "light", name: "Green" }),
        band("red-id", { name: "Red" }),
        band("unused-id", { name: "Blue" }),
      ]
    );
    const text = JSON.stringify(pkg);
    expect(text).not.toContain("green-id");
    expect(pkg.bands).toHaveLength(2);
    const [green, red] = pkg.items[0].bands!.at(-1)!;
    expect(pkg.bands.find(b => b.ref === green)?.strength).toBe("light");
    expect(pkg.bands.find(b => b.ref === red)?.strength).toBe("medium");
    expect(pkg.items[0].bands![0]).toEqual([green]);
  });
});

describe("build then plan", () => {
  it("round-trips every template item field except ids and bands", () => {
    const items = [
      item("w", {
        position: 0,
        section: "warmup",
        exerciseId: "plank",
        timed: true,
        targetMin: 30,
        targetMax: 30,
        restSec: null,
      }),
      item("a", {
        position: 1,
        supersetGroup: "A",
        note: "Slow down",
        loadKg: 10,
        setLoadsKg: "[10,12.5,15]",
      }),
      item("b", {
        position: 2,
        exerciseId: "row",
        section: "accessory",
        supersetGroup: "A",
        targetMin: null,
        targetMax: null,
      }),
    ];
    const exercises = [exercise("plank"), exercise("pushup"), exercise("row")];
    const plan = planShareImport(
      send(preset, items, exercises, []),
      receiver({ exercises, presetIds: [1, 7] }),
      ids()
    );

    expect(plan.preset).toEqual({
      id: 8,
      title: "Upper A",
      color: "#312e81",
      locked: false,
      pinned: false,
      position: 0,
      archived: false,
      emoji: null,
    });
    expect(plan.templateItems).toEqual(
      items.map((it, i) => ({
        ...it,
        id: `new-${i + 1}`,
        presetId: 8,
        // Hint and group stamps belong to the sender's phone
        targetChangedAt: null,
        targetHintSeenAt: null,
        stepSeenAt: null,
        groupId: null,
        groupItemId: null,
      }))
    );
  });

  it("drops the sender's exercise group links: the rows become plain rows", () => {
    const items = [item("a", { groupId: "g1", groupItemId: "gi1" })];
    const plan = planShareImport(
      send(preset, items, [exercise("pushup")], []),
      receiver({ exercises: [exercise("pushup")] }),
      ids()
    );
    expect(plan.templateItems[0].groupId).toBeNull();
    expect(plan.templateItems[0].groupItemId).toBeNull();
  });

  it("keeps the preset's emoji", () => {
    const plan = planShareImport(send({ ...preset, emoji: "🦵" }, [], [], []), receiver(), ids());
    expect(plan.preset.emoji).toBe("🦵");
    expect(plan.preset.title).toBe("Upper A");
  });

  it("reads a package sent before presets had an emoji", () => {
    const { emoji: _emoji, ...old } = buildShareSnapshot(preset, [], [], []).preset;
    const pkg = parseSharePackage(
      JSON.stringify({ ...buildShareSnapshot(preset, [], [], []), preset: old })
    );
    expect(planShareImport(pkg, receiver(), ids()).preset.emoji).toBeNull();
  });

  it("gives the first preset id 1 on an empty phone", () => {
    const plan = planShareImport(send(preset, [], [], []), receiver(), ids());
    expect(plan.preset.id).toBe(1);
  });
});

describe("planShareImport exercises", () => {
  it("maps an exercise the receiver has and keeps the receiver's edits", () => {
    const sender = exercise("pushup", { level: "advanced", loadStepKg: 2 });
    const mine = exercise("pushup", { level: "beginner", loadStepKg: 0.5 });
    const plan = planShareImport(
      send(preset, [item("a")], [sender], []),
      receiver({ exercises: [mine] }),
      ids()
    );
    expect(plan.newExercises).toEqual([]);
    expect(plan.templateItems[0].exerciseId).toBe("pushup");
  });

  it("plans an unknown custom exercise as new, with the sender's id and fields", () => {
    const custom = exercise("custom-1", {
      name: "Nordic curl",
      kind: "time",
      perSide: true,
      loadStyle: "external",
      muscles: '{"primary":["hamstrings"],"secondary":[]}',
      level: "advanced",
      loadStepKg: 2,
      timeStepSec: 15,
      image: "photo.jpg",
      video: "clip.mp4",
      archived: true,
    });
    const plan = planShareImport(
      send(preset, [item("a", { exerciseId: "custom-1" })], [custom], []),
      receiver(),
      ids()
    );
    expect(plan.newExercises).toEqual([
      // Photo and video stay on the sender's phone; an archived exercise comes back to life
      { ...custom, image: null, video: null, archived: false },
    ]);
  });

  it("does not duplicate a custom exercise the receiver already got", () => {
    const custom = exercise("custom-1");
    const plan = planShareImport(
      send(preset, [item("a", { exerciseId: "custom-1" })], [custom], []),
      receiver({ exercises: [exercise("custom-1", { name: "Renamed" })] }),
      ids()
    );
    expect(plan.newExercises).toEqual([]);
  });

  it("plans an exercise used twice only once", () => {
    const custom = exercise("custom-1");
    const items = [
      item("a", { exerciseId: "custom-1" }),
      item("b", { exerciseId: "custom-1", position: 1 }),
    ];
    const plan = planShareImport(send(preset, items, [custom], []), receiver(), ids());
    expect(plan.newExercises).toHaveLength(1);
  });
});

describe("planShareImport bands", () => {
  const planBands = (
    bands: string,
    senderBands: SelectEquipment[],
    receiverBands: SelectEquipment[]
  ) =>
    planShareImport(
      send(preset, [item("a", { bands })], [exercise("pushup")], senderBands),
      receiver({ exercises: [exercise("pushup")], equipment: receiverBands }),
      ids()
    );

  it("maps a band to the receiver's band of the same strength, lowest position first", () => {
    const plan = planBands(
      '[["s-red"]]',
      [band("s-red", { strength: "heavy" })],
      [
        band("r-medium", { strength: "medium", position: 0 }),
        band("r-heavy-2", { strength: "heavy", position: 2 }),
        band("r-heavy-1", { strength: "heavy", position: 1 }),
      ]
    );
    expect(plan.templateItems[0].bands).toBe('[["r-heavy-1"]]');
    expect(plan.unmatchedBands).toEqual([]);
  });

  it("ignores archived bands", () => {
    const plan = planBands(
      '[["s-red"]]',
      [band("s-red", { strength: "heavy" })],
      [
        band("r-old", { strength: "heavy", position: 0, archived: true }),
        band("r-new", { strength: "heavy", position: 1 }),
      ]
    );
    expect(plan.templateItems[0].bands).toBe('[["r-new"]]');
  });

  it("keeps each set's own bands", () => {
    const plan = planBands(
      '[["s-light"],["s-heavy"],[]]',
      [band("s-light", { strength: "light" }), band("s-heavy", { strength: "heavy" })],
      [band("r-light", { strength: "light" }), band("r-heavy", { strength: "heavy" })]
    );
    expect(JSON.parse(plan.templateItems[0].bands!)).toEqual([["r-light"], ["r-heavy"], []]);
  });

  it("leaves an unmatched band empty and reports it once", () => {
    const sender = band("s-xh", { strength: "extra_heavy", name: "Black", brand: "Acme" });
    const plan = planBands(
      '[["s-light","s-xh"],["s-xh"]]',
      [band("s-light", { strength: "light" }), sender],
      [band("r-light", { strength: "light" })]
    );
    expect(JSON.parse(plan.templateItems[0].bands!)).toEqual([["r-light"], []]);
    expect(plan.unmatchedBands).toEqual([
      {
        ref: expect.any(String),
        strength: "extra_heavy",
        name: "Black",
        brand: "Acme",
        color: "#ff0000",
        assistKg: 10,
        assistKgMax: 15,
      },
    ]);
  });

  it("falls back to last time's bands when no band matches", () => {
    const plan = planBands('[["s-xh"]]', [band("s-xh", { strength: "extra_heavy" })], []);
    expect(plan.templateItems[0].bands).toBeNull();
    expect(plan.unmatchedBands).toHaveLength(1);
  });
});

describe("parseSharePackage", () => {
  const valid = () => buildShareSnapshot(preset, [item("a")], [exercise("pushup")], []);
  const parse = (value: unknown) => () => parseSharePackage(JSON.stringify(value));

  it("reads a package and the sender's name", () => {
    const pkg = parseSharePackage(JSON.stringify({ ...valid(), sender: "Tomi" }));
    expect(pkg.sender).toBe("Tomi");
    expect(pkg.items).toHaveLength(1);
  });

  it("rejects text that is not JSON", () => {
    expect(() => parseSharePackage("not json")).toThrow(ShareError);
  });

  it("rejects another app's file", () => {
    expect(parse({ ...valid(), app: "impulse" })).toThrow(ShareError);
  });

  it("asks for an app update on an unknown version", () => {
    expect(parse({ ...valid(), version: SHARE_VERSION + 1 })).toThrow(/update/i);
  });

  it("rejects a package without a preset title", () => {
    expect(parse({ ...valid(), preset: { color: "#000" } })).toThrow(ShareError);
  });

  it("rejects an item without sets", () => {
    const pkg = valid();
    const { sets: _sets, ...broken } = pkg.items[0];
    expect(parse({ ...pkg, items: [broken] })).toThrow(ShareError);
  });

  it("rejects an item whose exercise is not in the package", () => {
    expect(parse({ ...valid(), exercises: [] })).toThrow(ShareError);
  });

  it("rejects an item whose band is not described", () => {
    const pkg = valid();
    expect(parse({ ...pkg, items: [{ ...pkg.items[0], bands: [["b9"]] }] })).toThrow(ShareError);
  });

  it("rejects an exercise without a name", () => {
    const pkg = valid();
    const { name: _name, ...broken } = pkg.exercises[0];
    expect(parse({ ...pkg, exercises: [broken] })).toThrow(ShareError);
  });
});
