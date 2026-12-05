import { describe, expect, it } from "@jest/globals";
import { diffLineText, removeReason, templateDiff, toSkip } from "../templateDiff";

const item = (id: string, exerciseId: string, sets: number) => ({ id, exerciseId, sets });
const done = (exerciseId: string, status: string, plannedSets: number, workSets: number) => ({
  id: `we-${exerciseId}`,
  exerciseId,
  status,
  plannedSets,
  workSets,
});

describe("templateDiff", () => {
  it("lists added, skipped and extra-set changes with their defaults", () => {
    const lines = templateDiff(
      [item("t1", "pull", 3), item("t2", "row", 3), item("t3", "dip", 3)],
      [
        done("pull", "planned", 3, 4),
        done("row", "skipped", 3, 0),
        done("dip", "planned", 3, 3),
        done("curl", "added", 0, 2),
      ]
    );
    expect(lines).toEqual([
      { type: "add", workoutExerciseId: "we-curl", exerciseId: "curl", sets: 2, checked: false },
      { type: "remove", templateItemId: "t2", exerciseId: "row", checked: false },
      { type: "sets", templateItemId: "t1", exerciseId: "pull", from: 3, to: 4, checked: false },
    ]);
  });
  it("offers to remove an exercise removed from the workout, unchecked, after skipped ones", () => {
    const lines = templateDiff(
      [item("t1", "pull", 3), item("t2", "row", 3), item("t3", "dip", 3)],
      [done("pull", "planned", 3, 3), done("dip", "skipped", 3, 0)]
    );
    expect(lines).toEqual([
      { type: "remove", templateItemId: "t3", exerciseId: "dip", checked: false },
      { type: "remove", templateItemId: "t2", exerciseId: "row", checked: false },
    ]);
  });
  it("is empty when the session matched the template", () => {
    expect(templateDiff([item("t1", "pull", 3)], [done("pull", "planned", 3, 3)])).toEqual([]);
  });
});

describe("toSkip", () => {
  it("returns planned exercises without confirmed sets", () => {
    expect(
      toSkip([
        done("pull", "planned", 3, 0),
        done("dip", "planned", 3, 1),
        done("curl", "added", 0, 0),
      ])
    ).toEqual(["we-pull"]);
  });
});

describe("diffLineText", () => {
  const add = {
    type: "add" as const,
    workoutExerciseId: "we",
    exerciseId: "push",
    sets: 3,
    checked: true,
  };

  it("says nothing extra the first time an exercise is added", () => {
    expect(diffLineText(add, "Push-ups")).toBe("Add Push-ups to template");
    expect(diffLineText(add, "Push-ups", 0)).toBe("Add Push-ups to template");
  });

  it("counts this workout on top of earlier adds", () => {
    expect(diffLineText(add, "Push-ups", 1)).toBe("Add Push-ups to template · added 2 times");
  });

  it("keeps the remove and sets wording", () => {
    expect(
      diffLineText(
        { type: "remove", templateItemId: "t", exerciseId: "dip", checked: false },
        "Dips"
      )
    ).toBe("Remove Dips from template");
    expect(
      diffLineText(
        { type: "sets", templateItemId: "t", exerciseId: "dip", from: 3, to: 4, checked: false },
        "Dips"
      )
    ).toBe("Dips: 3 → 4 sets");
  });
});

describe("removeReason", () => {
  it("says why removing is suggested", () => {
    expect(removeReason("skipped")).toBe("Suggested because you skipped it today");
    expect(removeReason("planned")).toBe("Suggested because you didn't do it today");
    expect(removeReason(undefined)).toBe("Suggested because you removed it from this workout");
  });
});
