import { describe, expect, it } from "@jest/globals";
import seed from "../../db/seed/exercises.json";
import { isWarmup } from "../../db/seed/library";
import {
  addedWarmup,
  missingDrills,
  pickWarmup,
  READY_WARMUPS,
  readyWarmup,
  sheetStart,
  suggestReason,
  warmupFor,
  warmupMinutes,
  warmupsIn,
  warmupsInLine,
  type WarmupMatchItem,
} from "../readyWarmups";
import { repsToSeconds } from "../timedRows";

const byName = new Map(seed.map(e => [e.name, e]));
const item = (name: string, pattern: string, section = "main"): WarmupMatchItem => ({
  name,
  pattern,
  section,
});

// The user's own routines on 2026-12-09, outside their Warm-up sections
const LEGS = [
  item("Elevated pistol squat", "legs"),
  item("Donkey Calf Raises", "legs", "accessory"),
  item("Kettlebell shin raise", "legs", "accessory"),
  item("Advanced dragonflag hold", "straight_arm"),
];
const PUSH = [
  item("Igor shoulder system", "mobility", "accessory"),
  item("Sideways wrist curl", "wrist_forearm", "accessory"),
  item("Straight-arm raise", "straight_arm", "accessory"),
  item("Bridge hold", "core", "accessory"),
  item("Wall HSPU", "vertical_push"),
  item("Dip", "vertical_push"),
  item("Elevated pike push-up", "vertical_push"),
];
const PULL = [
  item("Reverse wrist curl", "wrist_forearm", "accessory"),
  item("Standing pancake hinge", "mobility", "accessory"),
  item("Advanced tuck front lever", "straight_arm"),
  item("90/90 hip switch", "mobility", "accessory"),
  item("Reverse deadlift", "horizontal_pull"),
  item("Igor shoulder system", "mobility", "accessory"),
  item("Explosive pull-up", "vertical_pull"),
  item("Arm raise on stomach", "straight_arm"),
  item("Face pull on rings", "horizontal_pull"),
];
const HANDSTAND = [
  item("Handstand mobility shoulder stretch", "vertical_push"),
  item("Wall handstand", "vertical_push"),
];

describe("READY_WARMUPS", () => {
  it("only uses library exercises tagged for warm-up, once each per warm-up", () => {
    for (const w of READY_WARMUPS) {
      const ids = w.drills.map(d => d.exerciseId);
      expect([w.key, new Set(ids).size]).toEqual([w.key, ids.length]);
      for (const id of ids) expect([w.key, id, isWarmup(id)]).toEqual([w.key, id, true]);
    }
  });

  it("takes about five to eight minutes each", () => {
    const kindOf = (id: string) => seed.find(e => e.id === id);
    for (const w of READY_WARMUPS) {
      const minutes = warmupMinutes(w, kindOf);
      expect([w.key, minutes >= 4 && minutes <= 9]).toEqual([w.key, true]);
    }
  });

  it("keeps the snow warm-ups standing, with no wall needed", () => {
    const needsSupport = /\b(wall|chair|bench|post)\b/i;
    const offersSlope = /\b(pole|board)\b/i;
    const offFeet =
      /\b(kneel|kneeling|lie down|lie on|lying|sit on|seated|on all fours|hands and knees|plank|face down|face up|on your back)\b/i;
    for (const key of ["snowboard", "ski"] as const)
      for (const { exerciseId } of readyWarmup(key).drills) {
        const e = seed.find(x => x.id === exerciseId)!;
        for (const line of e.instructions) {
          expect([e.name, line, offFeet.test(line)]).toEqual([e.name, line, false]);
          if (needsSupport.test(line))
            expect([e.name, line, offersSlope.test(line)]).toEqual([e.name, line, true]);
        }
      }
  });

  it("counts a reps drill as its timed seconds, each side, plus 10 s to change over", () => {
    // 20 drills of 8 reps: 25 s each (3 s a rep would give 24 s)
    const drills = Array.from({ length: 20 }, () => ({ exerciseId: "x", target: 8 }));
    const w = { ...READY_WARMUPS[0], drills };
    const total = (perSide: boolean) => warmupMinutes(w, () => ({ kind: "reps", perSide }));
    expect(total(false)).toBe(Math.round((20 * (repsToSeconds(8) + 10)) / 60));
    expect(total(true)).toBe(Math.round((20 * (repsToSeconds(8) * 2 + 10)) / 60));
    expect(repsToSeconds(8)).toBe(25);
  });
});

describe("pickWarmup", () => {
  it("matches the user's routines", () => {
    expect(pickWarmup(LEGS)).toBe("legs");
    expect(pickWarmup(PUSH)).toBe("push");
    expect(pickWarmup(PULL)).toBe("pull");
    expect(pickWarmup(HANDSTAND)).toBe("handstand");
  });

  it("falls back to General for a tie, a spread-out routine or nothing to go on", () => {
    expect(pickWarmup([item("Squat", "legs"), item("Bench press", "horizontal_push")])).toBe(
      "general"
    );
    expect(
      pickWarmup([item("Curl", "arms"), item("Run", "cardio"), item("Squat", "legs", "accessory")])
    ).toBe("general");
    expect(pickWarmup([])).toBe("general");
    expect(pickWarmup([item("Stretch", "mobility")])).toBe("general");
  });

  it("suggests the snow warm-ups for snow sports, by name", () => {
    expect(pickWarmup([item("Snowboarding", "cardio")])).toBe("snowboard");
    expect(pickWarmup([item("Downhill skiing", "cardio")])).toBe("ski");
    expect(pickWarmup([item("Cross-country skiing", "cardio")])).toBe("ski");
    expect(pickWarmup([item("Ski touring", "cardio")])).toBe("ski");
    expect(pickWarmup([item("Basketball", "cardio")])).toBe("general");
  });

  it("doesn't take skipping for skiing", () => {
    expect(pickWarmup([item("Skipping", "cardio")])).toBe("general");
    expect(pickWarmup([item("Fast Skipping", "legs")])).toBe("legs");
  });

  it("ignores the Warm-up section", () => {
    expect(pickWarmup([...LEGS, ...HANDSTAND.map(i => ({ ...i, section: "warmup" }))])).toBe(
      "legs"
    );
  });
});

describe("warmupFor", () => {
  it("names the routine's exercises the warm-up fits, Main first", () => {
    expect(warmupFor(LEGS, "legs")).toBe("Elevated pistol squat, Donkey Calf Raises and 1 more");
    expect(warmupFor(HANDSTAND, "handstand")).toBe(
      "Handstand mobility shoulder stretch and Wall handstand"
    );
    expect(warmupFor([item("Squat", "legs")], "legs")).toBe("Squat");
  });
});

describe("readyWarmup with the phone's library", () => {
  it("leaves out drills the phone doesn't have", () => {
    const legs = readyWarmup("legs");
    const deleted = legs.drills[1].exerciseId;
    const library = new Set(legs.drills.map(d => d.exerciseId).filter(id => id !== deleted));
    expect(readyWarmup("legs", library).drills).toEqual(
      legs.drills.filter(d => d.exerciseId !== deleted)
    );
  });
});

describe("missingDrills", () => {
  it("leaves out drills the routine already has", () => {
    const legs = readyWarmup("legs");
    const left = missingDrills(legs, [legs.drills[0].exerciseId]);
    expect(left).toEqual(legs.drills.slice(1));
  });
});

describe("addedWarmup", () => {
  const legs = readyWarmup("legs");
  const adds = legs.drills.map((d, i) => ({
    workoutExerciseId: `we${i}`,
    exerciseId: d.exerciseId,
    section: "warmup",
  }));

  it("finds a whole warm-up added today in Warm-up", () => {
    expect(addedWarmup(adds, [])).toEqual({
      key: "legs",
      workoutExerciseIds: adds.map(a => a.workoutExerciseId),
    });
  });

  it("needs every drill, in Warm-up, and none of them in the routine yet", () => {
    expect(addedWarmup(adds.slice(1), [])).toBeNull();
    expect(
      addedWarmup(
        adds.map(a => ({ ...a, section: "main" })),
        []
      )
    ).toBeNull();
    expect(addedWarmup(adds, [legs.drills[2].exerciseId])).toBeNull();
  });

  it("counts only the drills the phone has, like the card", () => {
    const deleted = legs.drills[1].exerciseId;
    const library = new Set(legs.drills.map(d => d.exerciseId).filter(id => id !== deleted));
    const offered = adds.filter(a => a.exerciseId !== deleted);
    expect(addedWarmup(offered, [], library)).toEqual({
      key: "legs",
      workoutExerciseIds: offered.map(a => a.workoutExerciseId),
    });
  });
});

it("has the library names the drills were picked by", () => {
  expect(byName.get("Hip Bridge Hold")?.id).toBe(readyWarmup("legs").drills[5].exerciseId);
});

describe("warmupsIn", () => {
  const ids = (key: Parameters<typeof readyWarmup>[0]) =>
    readyWarmup(key).drills.map(d => d.exerciseId);

  it("counts a warm-up once all its drills are in Warm-up", () => {
    expect(warmupsIn(ids("pull"))).toEqual(["pull"]);
    expect(warmupsIn(ids("pull").slice(1))).toEqual([]);
  });

  it("finds several, in the list's order, when two are in", () => {
    expect(warmupsIn([...ids("legs"), ...ids("general")])).toEqual(["general", "legs"]);
  });

  it("ignores drills the phone doesn't have, but never counts an empty warm-up", () => {
    const [deleted, ...rest] = ids("pull");
    const library = new Set(READY_WARMUPS.flatMap(w => w.drills.map(d => d.exerciseId)));
    library.delete(deleted);
    expect(warmupsIn(rest, library)).toEqual(["pull"]);
    expect(warmupsIn([], new Set())).toEqual([]);
  });
});

describe("warmupsInLine", () => {
  it("names one or several", () => {
    expect(warmupsInLine(["pull"])).toBe("Pull warm-up is in");
    expect(warmupsInLine(["pull", "legs"])).toBe("Pull + Legs warm-ups are in");
  });
});

describe("suggestReason", () => {
  it("says which group most of the routine is, with its exercises", () => {
    expect(suggestReason(PULL, "pull")).toBe(
      "Suggested: most of this routine is pulling (Reverse deadlift, Explosive pull-up and 1 more)"
    );
  });

  it("names snowboarding", () => {
    expect(suggestReason([item("Snowboarding", "cardio")], "snowboard")).toBe(
      "Suggested: most of this routine is snowboarding (Snowboarding)"
    );
  });

  it("calls General a mix", () => {
    expect(suggestReason([item("Pull-up", "vertical_pull")], "general", "workout")).toBe(
      "Suggested: this workout is a mix (Pull-up)"
    );
  });
});

describe("sheetStart", () => {
  it("opens on the suggestion until it is in, then on the first one not in", () => {
    expect(sheetStart("pull", [])).toBe("pull");
    expect(sheetStart("pull", ["pull"])).toBe("general");
    expect(sheetStart("general", ["general", "legs"])).toBe("push");
  });
});
