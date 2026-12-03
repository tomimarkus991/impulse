import { describe, expect, it } from "@jest/globals";
import { BACK_ANCHORS, FRONT_ANCHORS } from "../../components/exercises/bodyAnchors";
import { CHIP_HEIGHT, figureBox, GROUP_GAP, LABEL_GAP, placeLabels, type Spot } from "../bodyLabels";

// A plain body 200 units wide in the middle of a 600 × 1000 canvas, no arms
const EMPTY = { step: 100, left: Array(11).fill(200), right: Array(11).fill(400) };
const box = { width: 600, height: 1000, figX: 0, scale: 1 };

describe("placeLabels", () => {
  it("puts a label level with its spot when the row is free", () => {
    const [p] = placeLabels(
      [{ key: "chest", side: "R", x: 350, y: 300 }],
      { chest: 80 },
      box,
      EMPTY
    );
    expect(p).toMatchObject({ key: "chest", x: 520, y: 300, w: 80, ax: 350, ay: 300 });
  });

  it("keeps labels in a column a full gap apart", () => {
    const placed = placeLabels(
      [
        { key: "biceps", side: "L", x: 250, y: 300 },
        { key: "shoulders", side: "L", x: 250, y: 290 },
        { key: "forearms", side: "L", x: 250, y: 310 },
      ],
      { biceps: 60, shoulders: 80, forearms: 80 },
      box,
      EMPTY
    );
    const ys = placed.map(p => p.y).sort((a, b) => a - b);
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(LABEL_GAP);
    expect(ys[2] - ys[1]).toBeGreaterThanOrEqual(LABEL_GAP);
  });

  it("moves a label off a row where the body reaches into its column", () => {
    // An arm reaches to x = 50 between y = 300 and y = 500
    const left = EMPTY.left.map((x, i) => (i >= 3 && i <= 5 ? 50 : x));
    const [p] = placeLabels(
      [{ key: "forearms", side: "L", x: 60, y: 400 }],
      { forearms: 90 },
      box,
      { ...EMPTY, left }
    );
    // Free below 600 minus half a label and the padding, or above 200 plus the same
    expect(p.y >= 600 + CHIP_HEIGHT / 2 || p.y <= 200 - CHIP_HEIGHT / 2).toBe(true);
  });
});

describe("sub-labels", () => {
  it("hang right under their label and never swap with it", () => {
    const placed = placeLabels(
      [
        { key: "glutes", side: "R", x: 380, y: 300 },
        { key: "part:max", side: "R", x: 380, y: 300.01, follows: true },
        { key: "part:side", side: "R", x: 380, y: 300.02, follows: true },
        { key: "hamstrings", side: "R", x: 300, y: 330 },
      ],
      { glutes: 70, "part:max": 50, "part:side": 80, hamstrings: 90 },
      box,
      EMPTY
    );
    const y = Object.fromEntries(placed.map(p => [p.key, p.y]));
    expect(y["part:max"] - y.glutes).toBe(LABEL_GAP);
    expect(y["part:side"] - y["part:max"]).toBe(LABEL_GAP);
    // The next label keeps clear of the group, so it doesn't read as a third part
    expect(y.hamstrings - y["part:side"]).toBe(LABEL_GAP + GROUP_GAP);
  });
});

describe("figureBox", () => {
  it("fits the figure between the label columns, up to 240 wide", () => {
    expect(figureBox(375).scale * 660.46).toBeCloseTo(375 - 180, 0);
    expect(figureBox(600).scale * 660.46).toBeCloseTo(240, 0);
  });
});

const crossing = ([x1, y1, x2, y2]: number[], [x3, y3, x4, y4]: number[]) => {
  const turn = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) =>
    Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  return (
    turn(x1, y1, x2, y2, x3, y3) * turn(x1, y1, x2, y2, x4, y4) < 0 &&
    turn(x3, y3, x4, y4, x1, y1) * turn(x3, y3, x4, y4, x2, y2) < 0
  );
};

describe("the real body", () => {
  // Rough label widths, as the app measures them
  const width = (key: string) => 40 + key.length * 6.5;
  for (const [name, anchors] of [
    ["front", FRONT_ANCHORS],
    ["back", BACK_ANCHORS],
  ] as const) {
    for (const mode of ["muscles", "joints", "glute parts"] as const) {
      for (const stage of [360, 375, 393, 430]) {
        it(`${name} ${mode} at ${stage}pt: no labels overlap and no lines cross`, () => {
          const fb = figureBox(stage);
          // Glute parts: the muscles with Max and Med & min hanging under Glutes
          const spots: Spot<string>[] =
            mode === "glute parts"
              ? anchors.muscles.flatMap(s =>
                  s.key === "glutes"
                    ? [
                        s,
                        { ...s, key: "part:max", y: s.y + 0.01, follows: true },
                        { ...s, key: "part:side", y: s.y + 0.02, follows: true },
                      ]
                    : [s]
                )
              : anchors[mode];
          const widths = Object.fromEntries(spots.map(s => [s.key, width(s.key)]));
          const placed = placeLabels(spots, widths, fb, {
            step: 8,
            left: anchors.left,
            right: anchors.right,
          });
          expect(placed).toHaveLength(spots.length);
          for (const side of ["L", "R"]) {
            const ys = placed
              .filter(p => p.side === side)
              .map(p => p.y)
              .sort((a, b) => a - b);
            for (let i = 1; i < ys.length; i++) {
              expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(LABEL_GAP);
            }
            // A sub-label has no line
            const lines = placed
              .filter(p => p.side === side && !p.follows)
              .map(p => [side === "L" ? p.x + p.w : p.x, p.y, p.ax, p.ay]);
            for (let i = 0; i < lines.length; i++) {
              for (let j = i + 1; j < lines.length; j++) {
                expect(crossing(lines[i], lines[j])).toBe(false);
              }
            }
            for (const y of ys) {
              expect(y).toBeGreaterThanOrEqual(CHIP_HEIGHT / 2);
              expect(y).toBeLessThanOrEqual(fb.height - CHIP_HEIGHT / 2);
            }
          }
        });
      }
    }
  }
});
