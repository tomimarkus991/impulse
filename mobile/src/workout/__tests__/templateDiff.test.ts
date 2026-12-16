import { describe, expect, it } from "@jest/globals";
import {
  type DiffRowText,
  diffRowText,
  savedChangesText,
  templateDiff,
  toSkip,
} from "../templateDiff";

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
  it("leaves out an exercise a guardrail skipped", () => {
    const lines = templateDiff(
      [item("t1", "pistol", 3)],
      [{ ...done("pistol", "skipped", 3, 0), guardrailSkip: true }]
    );
    expect(lines).toEqual([]);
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
  it("matches an easier step a guardrail swapped in to the routine exercise it replaced", () => {
    const lines = templateDiff(
      [item("t1", "pistol", 2)],
      [{ ...done("pistol-negative", "planned", 2, 3), routineExerciseId: "pistol" }]
    );
    // No "remove Pistol squat": it was swapped, not dropped; extra sets still count
    expect(lines).toEqual([
      { type: "sets", templateItemId: "t1", exerciseId: "pistol", from: 2, to: 3, checked: false },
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
      action: { text: "Add", at: "start" },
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
      action: { text: "Remove", at: "start" },
    });
    const why = diffRowText(remove, {
      name,
      skipped: { label: "Pain: Left elbow 5", icon: "pain" },
    });
    expect(why.reason).toBe("skipped · Pain: Left elbow 5");
    expect(why.reasonIcon).toBe("pain");
  });

  it("says a remove line with no workout row was removed from the workout", () => {
    expect(diffRowText(remove, { name }).reason).toBe("removed from the workout");
    expect(diffRowText(remove, { name, skipped: null }).reason).toBe("removed from the workout");
  });

  it("puts a set change after the name and says what you did today", () => {
    expect(
      diffRowText(
        { type: "sets", templateItemId: "t", exerciseId: "dip", from: 3, to: 4, checked: false },
        { name }
      )
    ).toEqual({
      kind: "sets",
      title: "Dips",
      reason: "you did 4 today",
      label: "Dips: 3 → 4 sets, you did 4 today",
      action: { text: "3 → 4 sets", at: "end" },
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

describe("savedChangesText", () => {
  const row = (kind: DiffRowText["kind"], title: string, action?: DiffRowText["action"]) => ({
    kind,
    title,
    reason: "",
    label: "",
    action,
  });

  it("says nothing with nothing ticked", () => {
    expect(savedChangesText([])).toBeNull();
  });

  it("names each change in words", () => {
    expect(savedChangesText([row("remove", "Dips"), row("add", "Face pulls")])).toBe(
      "Dips removed, Face pulls added"
    );
    expect(savedChangesText([row("sets", "Bench", { text: "3 → 4 sets", at: "end" })])).toBe(
      "Bench 3 → 4 sets"
    );
    expect(savedChangesText([row("order", "Keep today's order")])).toBe("today's order kept");
  });

  it("names two and counts the rest", () => {
    expect(
      savedChangesText([
        row("remove", "Dips"),
        row("add", "Face pulls"),
        row("order", "x"),
        row("supersets", "y"),
      ])
    ).toBe("Dips removed, Face pulls added +2 more");
  });
});

describe("the ready warm-up line", () => {
  it("reads as one Add with its drill count", () => {
    const row = diffRowText(
      { type: "warmup", key: "legs", workoutExerciseIds: ["a", "b", "c"], checked: true },
      { name: id => id }
    );
    expect(row).toEqual({
      kind: "warmup",
      title: "Legs warm-up",
      reason: "3 drills in Warm-up, from now on",
      label: "Add the Legs warm-up to the template, 3 drills in Warm-up, from now on",
      action: { text: "Add", at: "start" },
    });
    expect(savedChangesText([row])).toBe("Legs warm-up added");
  });
});
