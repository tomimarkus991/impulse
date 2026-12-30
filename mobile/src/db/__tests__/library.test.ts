import { describe, expect, it } from "@jest/globals";
import {
  isBothWays,
  isCalisthenics,
  isWarmup,
  libraryPhotos,
  switchSecondsOf,
  licenseName,
  licenseUrl,
  photoCredit,
  photoFileName,
  photosOf,
} from "../seed/library";
import seed from "../seed/exercises.json";
import { laddersFor } from "../../workout/progressions";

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

describe("isBothWays", () => {
  it("marks drills that circle one way, then the other", () => {
    for (const name of [
      "Wrist Circles",
      "Arm Circles",
      "Ankle Circles",
      "Chin Circles",
      "Gate Openers",
    ])
      expect([name, isBothWays(id(name))]).toEqual([name, true]);
  });

  it("leaves out side-to-side twists and exercises made in the app", () => {
    for (const name of ["Trunk Twists", "Neck Rotation", "Teacup Rotation", "Shoulder Rotations"])
      expect([name, isBothWays(id(name))]).toEqual([name, false]);
    expect(isBothWays("made-in-the-app")).toBe(false);
  });
});

describe("switchSecondsOf", () => {
  it("1 s where you stay put and swap the limb, 5 s where you get up or turn around", () => {
    for (const name of ["Ankle Circles", "Standing Hip Circles", "Gate Openers", "Tree Pose"])
      expect([name, switchSecondsOf(id(name))]).toEqual([name, 1]);
    for (const name of [
      "Kneeling Wall Arm Circles",
      "Pigeon Stretch",
      "Couch Stretch",
      "Sleeper Stretch",
      "Lizard Pose",
    ])
      expect([name, switchSecondsOf(id(name))]).toEqual([name, 5]);
  });

  it("3 s otherwise, and for exercises made in the app", () => {
    for (const name of ["Fire Hydrant Circles", "Low Lunge", "Lying Figure Four Stretch"])
      expect([name, switchSecondsOf(id(name))]).toEqual([name, 3]);
    expect(switchSecondsOf("made-in-the-app")).toBe(3);
  });

  it("only per-side drills have one, and only 1 or 5", () => {
    for (const e of seed)
      if ("switchSec" in e) {
        expect([e.name, e.perSide]).toEqual([e.name, true]);
        expect([1, 5]).toContain(e.switchSec);
      }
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

  describe("push-ups", () => {
    // As the phone stores them: library exercises with no ladder edits of their own
    const rows = seed.map(e => ({ ...e, archived: false, progressions: null }));
    const row = (name: string) => rows.find(e => e.name === name)!;
    const ladder = (goal: string) =>
      laddersFor(row(goal), rows)
        .find(l => l.goal.id === id(goal))!
        .steps.map(e => e.name);
    const hspuPath = [
      "Push-up",
      "Pike push-up",
      "Pike push-up on low parallettes",
      "Pike push-up on high parallettes",
      "Elevated pike push-up",
      "Elevated deep pike push-up",
      "Wall HSPU",
      "Freestanding HSPU",
    ];

    it("climb to Push-up from the wall, then incline, then knees", () => {
      expect(ladder("Push-up")).toEqual([
        "Wall push-up",
        "Incline Push-Up",
        "Knee Push-Ups",
        "Push-up",
      ]);
    });

    it("climb to Single-Arm Push-Up through diamond, decline and archer", () => {
      expect(ladder("Single-Arm Push-Up")).toEqual([
        "Incline Push-Up",
        "Push-up",
        "Diamond push-up",
        "Decline Push-Up",
        "Archer push-up",
        "Single-Arm Push-Up",
      ]);
    });

    it("keep the handstand push-up and deep ladders as they were", () => {
      expect(ladder("Freestanding HSPU")).toEqual(hspuPath);
      expect(ladder("Deep handstand push-up")).toEqual([
        "Elevated deep pike push-up",
        "Wall HSPU",
        "Freestanding HSPU",
        "Deep handstand push-up",
      ]);
    });

    it("end the handstand push-up path at the 90-degree handstand push-up", () => {
      expect(ladder("90-degree handstand push-up")).toEqual([
        ...hspuPath,
        "Deep handstand push-up",
        "90-degree handstand push-up",
      ]);
    });

    it("show the 90-degree handstand push-up as a later goal from Push-up and the HSPU steps", () => {
      for (const name of [...hspuPath, "Deep handstand push-up"])
        expect([name, laddersFor(row(name), rows).map(l => l.goal.name)]).toEqual([
          name,
          expect.arrayContaining(["90-degree handstand push-up"]),
        ]);
    });

    it("add Wall push-up and Archer push-up filled in like the curated entries", () => {
      for (const name of ["Wall push-up", "Archer push-up"]) {
        const e = seed.find(x => x.name === name)!;
        expect(e).toMatchObject({
          kind: "reps",
          loadStyle: "bodyweight",
          pattern: "horizontal_push",
          equipment: "body only",
          checked: true,
          calisthenics: true,
          source: null,
        });
        expect(e.areas.length).toBeGreaterThan(0);
        expect(e.muscles.primary.length).toBeGreaterThan(0);
        expect(e.instructions.length).toBeGreaterThanOrEqual(3);
        expect(e.mistakes!.length).toBeGreaterThanOrEqual(3);
        expect(e.benefits!.length).toBeGreaterThanOrEqual(3);
        expect(isCalisthenics(e.id)).toBe(true);
      }
      expect(seed.find(x => x.name === "Wall push-up")!.level).toBe("beginner");
      expect(seed.find(x => x.name === "Archer push-up")).toMatchObject({
        level: "advanced",
        perSide: true,
      });
    });

    it("come in a new batch so phones that have the app receive them", () => {
      const batch = seed.find(x => x.name === "Wall push-up")!.batch;
      expect(batch).toBe(12);
      expect(seed.filter(e => e.batch === batch).map(e => e.name)).toEqual([
        "Wall push-up",
        "Archer push-up",
      ]);
    });
  });

  it("brings Prone press-up in the newest batch, as a gentle back mobility move", () => {
    const e = seed.find(x => x.name === "Prone press-up")!;
    expect(Math.max(...seed.map(x => x.batch))).toBe(e.batch);
    expect(e.batch).toBe(13);
    expect([e.kind, e.pattern, e.level]).toEqual(["reps", "mobility", "beginner"]);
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
