import { describe, expect, it } from "@jest/globals";
import {
  isCalisthenics,
  isWarmup,
  libraryPhotos,
  licenseName,
  licenseUrl,
  photoCredit,
  photoFileName,
  photosOf,
} from "../seed/library";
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
    for (const name of [
      "Arm Circles",
      "Jumping jacks",
      "Scapular pull-up",
      "Cossack squat",
      "Bodyweight Squat",
    ])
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

  it("no longer lists Scapular depression, merged into Scapular pull-up by migration 0051", () => {
    expect(ids.has("6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e")).toBe(false);
  });

  it("no longer lists Assisted pistol squat, now the Used assistance tag (migration 0052)", () => {
    expect(ids.has("2eef32af-4fd6-4519-a5bf-ac1e24d3fdc7")).toBe(false);
  });
});

describe("band shoulder warm-ups", () => {
  it("are horizontal pulls, not overhead presses", () => {
    expect(seed.find(e => e.name === "Band Pull Apart")!.pattern).toBe("horizontal_pull");
    expect(seed.find(e => e.name === "Band external rotation")!.pattern).toBe("horizontal_pull");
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
    expect(seed.filter(e => e.batch === plain.batch)).toEqual([plain]);
  });
});

describe("checked", () => {
  it("marks every entry as done or still to fill", () => {
    expect(seed.filter(e => typeof e.checked !== "boolean").map(e => e.name)).toEqual([]);
  });
});

describe("photo licences", () => {
  it("names and links each wger licence", () => {
    expect(licenseName("CC-BY-SA 4")).toBe("CC BY-SA 4.0");
    expect(licenseUrl("CC-BY-SA 4")).toBe("https://creativecommons.org/licenses/by-sa/4.0/");
    expect(licenseUrl("CC-BY-SA 3")).toBe("https://creativecommons.org/licenses/by-sa/3.0/");
  });
  it("has a link for every licence in the seed's credited photos", () => {
    for (const e of seed)
      for (const p of libraryPhotos(e.id))
        if (p.source === "wger") expect(licenseUrl(p.license)).not.toBeNull();
  });
});

describe("library photos", () => {
  it("keeps free-exercise-db's start and end photos, uncredited", () => {
    const photos = libraryPhotos(id("Dip"));
    expect(photos.map(p => p.url)).toEqual([
      "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Parallel_Bar_Dip/0.jpg",
      "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Parallel_Bar_Dip/1.jpg",
    ]);
    expect(photoCredit(photos)).toBeNull();
  });
  it("shows every wger photo where free-exercise-db has none, with its credit", () => {
    const photos = libraryPhotos(id("Leg raise"));
    expect(photos).toHaveLength(2);
    expect(photos.every(p => p.source === "wger")).toBe(true);
    expect(photoCredit(photos)).toBe("wger · Everkinetic · CC BY-SA 3");
  });
  it("lists each author and licence once, and leaves out a missing author", () => {
    expect(
      photoCredit([
        {
          source: "wger",
          url: "a",
          page: "p",
          license: "CC-BY-SA 4",
          author: "gustavo5",
          ai: false,
        },
        {
          source: "wger",
          url: "b",
          page: "p",
          license: "CC-BY-SA 3",
          author: "Everkinetic",
          ai: false,
        },
        {
          source: "wger",
          url: "c",
          page: "p",
          license: "CC-BY-SA 3",
          author: "Everkinetic",
          ai: false,
        },
        { source: "wger", url: "d", page: "p", license: "CC-BY-SA 4", author: null, ai: true },
      ])
    ).toBe("wger · gustavo5 · Everkinetic · CC BY-SA 4, CC BY-SA 3");
  });
  it("keeps each matched photo's source page, licence and author in the seed", () => {
    const listed = seed.flatMap(e =>
      "photos" in e ? (e.photos as { page: string; license: string }[]) : []
    );
    expect(listed.length).toBeGreaterThan(40);
    expect(listed.every(p => p.page.startsWith("https://") && p.license)).toBe(true);
  });
  it("has none for an exercise without a match", () => {
    expect(libraryPhotos(id("Front lever"))).toEqual([]);
  });
});

describe("Impulse's own photos", () => {
  const own = (id: string, n: number, v: string) =>
    `https://imagedelivery.net/HASH/impulse/exercises/${id}/${n}/public?v=${v}`;
  const dip = seed.find(e => e.name === "Dip")!;

  it("replace free-exercise-db's and wger's, in order, without a credit", () => {
    const photos = photosOf({ ...dip, pictures: [own(dip.id, 1, "aa"), own(dip.id, 2, "bb")] });
    expect(photos.map(p => p.url)).toEqual([own(dip.id, 1, "aa"), own(dip.id, 2, "bb")]);
    expect(photos.every(p => p.source === "impulse")).toBe(true);
    expect(photoCredit(photos)).toBeNull();
  });
  it("leave the library's photos when there are none", () => {
    expect(photosOf({ ...dip, pictures: [] })).toEqual(photosOf(dip));
  });
  it("are cached under the exercise, the photo's place and its version", () => {
    const [photo] = photosOf({ ...dip, pictures: [own("ex-1", 2, "3f9a1c0d")] });
    expect(photoFileName(photo)).toBe("impulse-ex-1-2-3f9a1c0d.webp");
  });
  it("get a new file name when the photo is replaced", () => {
    const [a] = photosOf({ ...dip, pictures: [own("ex-1", 1, "aaaa")] });
    const [b] = photosOf({ ...dip, pictures: [own("ex-1", 1, "bbbb")] });
    expect(photoFileName(a)).not.toBe(photoFileName(b));
  });
  it("keep free-exercise-db's and wger's cache names", () => {
    expect(photosOf(dip).map(photoFileName)).toEqual([
      "Parallel_Bar_Dip-0.jpg",
      "Parallel_Bar_Dip-1.jpg",
    ]);
    const legRaise = seed.find(e => e.name === "Leg raise")!;
    expect(
      photosOf(legRaise)
        .map(photoFileName)
        .every(n => n.startsWith("wger-"))
    ).toBe(true);
  });
});

describe("batch 10: sports and snow sports", () => {
  const batch = seed.filter(e => e.batch === 10);
  const SPORTS = [
    "Snowboarding",
    "Downhill skiing",
    "Cross-country skiing",
    "Ski touring",
    "Basketball",
    "Football",
    "Volleyball",
    "Floorball",
    "Ice hockey",
    "Tennis",
    "Padel",
    "Badminton",
    "Karate",
    "Judo",
    "Boxing",
    "Kickboxing",
    "Brazilian jiu-jitsu",
    "Wrestling",
    "Swimming",
    "Hiking",
    "Yoga class",
    "Dancing",
  ];

  it("gives every new entry its own uuid4 id", () => {
    const uuid4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(batch.filter(e => !uuid4.test(e.id)).map(e => e.name)).toEqual([]);
    expect(new Set(seed.map(e => e.id)).size).toBe(seed.length);
  });

  it("is reviewed", () => {
    expect(batch.filter(e => e.checked !== true).map(e => e.name)).toEqual([]);
  });

  it("logs every sport in minutes as bodyweight cardio", () => {
    for (const name of SPORTS) {
      const e = batch.find(x => x.name === name);
      expect([name, e?.kind, e?.pattern, e?.loadStyle]).toEqual([
        name,
        "duration",
        "cardio",
        "bodyweight",
      ]);
    }
  });
});
