import { describe, expect, it } from "@jest/globals";
import { withoutRewarm } from "../rewarm";
import { routineOrder } from "../routineOrder";
import { templateDiff } from "../templateDiff";

// The finish page's checklist, fed as FinishPage feeds it: re-warm rows left out first
const row = (id: string, exerciseId: string, position: number, rewarm = false) => ({
  id,
  exerciseId,
  position,
  section: "warmup",
  supersetGroup: null,
  rewarm,
});

describe("re-warm rows on the finish checklist", () => {
  const template = [
    { id: "t-jj", exerciseId: "jj", sets: 1, position: 0, section: "warmup", supersetGroup: null },
    {
      id: "t-lunge",
      exerciseId: "lunge",
      sets: 1,
      position: 1,
      section: "warmup",
      supersetGroup: null,
    },
  ];

  it("offers no removal for a skipped re-warm drill that is also in the routine", () => {
    const rows = [row("we-jj", "jj", 2), row("we-lunge", "lunge", 3), row("re-jj", "jj", 0, true)];
    const counts = [
      { id: "we-jj", exerciseId: "jj", status: "done", plannedSets: 1, workSets: 0 },
      { id: "we-lunge", exerciseId: "lunge", status: "done", plannedSets: 1, workSets: 0 },
      { id: "re-jj", exerciseId: "jj", status: "skipped", plannedSets: 1, workSets: 0 },
    ];
    expect(templateDiff(template, withoutRewarm(counts, rows))).toEqual([]);
  });

  it("asks for no new order when the re-warm ran its drills in another order", () => {
    const rows = [
      row("re-lunge", "lunge", 0, true),
      row("re-jj", "jj", 1, true),
      row("we-jj", "jj", 2),
      row("we-lunge", "lunge", 3),
    ];
    expect(routineOrder(template, withoutRewarm(rows, rows))).toEqual({ changes: [], moves: [] });
    // Without the filter the re-warm's order would leak in
    expect(routineOrder(template, rows).moves).not.toEqual([]);
  });
});
