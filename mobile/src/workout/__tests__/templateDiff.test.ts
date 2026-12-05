import { describe, expect, it } from "@jest/globals";
import { diffRowText, templateDiff, toSkip } from "../templateDiff";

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

describe("diffRowText", () => {
  const names: Record<string, string> = {
    push: "Push-ups",
    dip: "Dips",
    hspu: "Wall HSPU",
    pike: "Pike",
    raise: "Raises",
    lsit: "L-sit",
  };
  const name = (id: string) => names[id] ?? "Exercise";
  const add = {
    type: "add" as const,
    workoutExerciseId: "we",
    exerciseId: "push",
    sets: 3,
    checked: true,
  };
  const remove = {
    type: "remove" as const,
    templateItemId: "t",
    exerciseId: "dip",
    checked: false,
  };

  it("names an added exercise and how many sets it got", () => {
    expect(diffRowText(add, { name })).toEqual({
      kind: "add",
      title: "Push-ups",
      reason: "did 3 sets",
      label: "Add Push-ups to template, did 3 sets",
    });
    expect(diffRowText({ ...add, sets: 1 }, { name, pastAdds: 0 }).reason).toBe("did 1 set");
  });

  it("counts this workout on top of earlier adds", () => {
    expect(diffRowText(add, { name, pastAdds: 1 }).reason).toBe("did 3 sets · added 2 times");
  });

  it("says a remove line was skipped, with why when spots were given", () => {
    expect(diffRowText(remove, { name, skipped: { label: null } })).toEqual({
      kind: "remove",
      title: "Dips",
      reason: "skipped",
      label: "Remove Dips from template, skipped",
    });
    expect(diffRowText(remove, { name, skipped: { label: "🤕 Left elbow 5" } }).reason).toBe(
      "skipped · 🤕 Left elbow 5"
    );
  });

  it("says a remove line with no workout row was removed from the workout", () => {
    expect(diffRowText(remove, { name }).reason).toBe("removed from the workout");
    expect(diffRowText(remove, { name, skipped: null }).reason).toBe("removed from the workout");
  });

  it("shows a set change as from → to", () => {
    expect(
      diffRowText(
        { type: "sets", templateItemId: "t", exerciseId: "dip", from: 3, to: 4, checked: false },
        { name }
      )
    ).toEqual({
      kind: "sets",
      title: "Dips",
      reason: "3 → 4 sets",
      label: "Dips: 3 → 4 sets",
    });
  });

  it("titles the order line and lists what moved", () => {
    expect(
      diffRowText(
        {
          type: "order",
          moves: [
            { exerciseId: "dip", afterExerciseId: "hspu" },
            { exerciseId: "pike", afterExerciseId: null },
          ],
          changes: [],
          checked: false,
        },
        { name }
      )
    ).toEqual({
      kind: "order",
      title: "Keep today's order",
      reason: "Dips after Wall HSPU, Pike first",
      label: "Keep today's order: Dips after Wall HSPU, Pike first",
    });
  });

  it("titles the supersets line and lists the groups", () => {
    expect(
      diffRowText(
        {
          type: "supersets",
          together: [["raise", "dip"]],
          alone: ["pike", "lsit"],
          changes: [],
          checked: false,
        },
        { name }
      )
    ).toEqual({
      kind: "supersets",
      title: "Keep today's supersets",
      reason: "Raises + Dips together; Pike, L-sit on their own",
      label: "Keep today's supersets: Raises + Dips together; Pike, L-sit on their own",
    });
    expect(
      diffRowText(
        { type: "supersets", together: [["raise", "dip"]], alone: [], changes: [], checked: false },
        { name }
      ).reason
    ).toBe("Raises + Dips together");
  });
});
