import { describe, expect, it } from "@jest/globals";
import type { SiteEntry } from "../../../measure/rules";
import { allWarnings } from "../index";
import { sideGapWarnings } from "../sideGap";
import type { GuardrailInput } from "../types";

const NOW = new Date(2026, 11, 14, 8);
const e = (at: string, side: "left" | "right", cm: number, pumped = false): SiteEntry => ({
  at,
  site: "upperArmFlexed",
  side,
  cm,
  cm2: null,
  pumped,
});
const input = (measurements: SiteEntry[]): GuardrailInput => ({
  sets: [],
  exercises: new Map(),
  outcomes: [],
  pain: [],
  now: NOW,
  measurements,
});

describe("sideGapWarnings", () => {
  it("one session with a gap doesn't fire", () => {
    expect(
      sideGapWarnings(input([e("2026-12-14", "left", 35.0), e("2026-12-14", "right", 36.2)]))
    ).toEqual([]);
  });

  it("two sessions in a row with the same side smaller fire one blue warning", () => {
    const w = sideGapWarnings(
      input([
        e("2026-11-16", "left", 35.0),
        e("2026-11-16", "right", 36.1),
        e("2026-12-14", "left", 35.2),
        e("2026-12-14", "right", 36.4),
      ])
    );
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({
      rule: "sideGap",
      key: "sideGap:upperArmFlexed",
      severity: "blue",
      subject: "Upper arm (flexed)",
      title: "Left upper arm (flexed) 1.2 cm smaller",
      reason: "Two measurements in a row. A gap this size can mean one side is doing less work.",
      level: 1.2,
      fix: null,
    });
    expect(w[0].startOnly).toBeUndefined();
    expect(w[0].spot).toBeUndefined();
    expect(w[0].regions).toBeUndefined();
  });

  it("a flipped side doesn't fire", () => {
    expect(
      sideGapWarnings(
        input([
          e("2026-11-16", "left", 35.0),
          e("2026-11-16", "right", 36.1),
          e("2026-12-14", "left", 36.4),
          e("2026-12-14", "right", 35.2),
        ])
      )
    ).toEqual([]);
  });

  it("pumped sessions are skipped", () => {
    const w = sideGapWarnings(
      input([
        e("2026-10-19", "left", 35.0),
        e("2026-10-19", "right", 36.0),
        e("2026-11-16", "left", 35.0),
        e("2026-11-16", "right", 36.1),
        // Pumped and even: it would break the run if it counted
        e("2026-12-14", "left", 37.0, true),
        e("2026-12-14", "right", 37.0, true),
      ])
    );
    expect(w).toHaveLength(1);
    expect(w[0].level).toBe(1.1);
  });

  it("a gap under 1.0 cm doesn't fire", () => {
    expect(
      sideGapWarnings(
        input([
          e("2026-11-16", "left", 35.0),
          e("2026-11-16", "right", 35.9),
          e("2026-12-14", "left", 35.2),
          e("2026-12-14", "right", 36.1),
        ])
      )
    ).toEqual([]);
  });

  it("is quiet without measurements, and allWarnings includes it", () => {
    expect(sideGapWarnings({ ...input([]), measurements: undefined })).toEqual([]);
    expect(
      allWarnings(
        input([
          e("2026-11-16", "left", 35.0),
          e("2026-11-16", "right", 36.1),
          e("2026-12-14", "left", 35.2),
          e("2026-12-14", "right", 36.4),
        ])
      ).map(w => w.rule)
    ).toEqual(["sideGap"]);
  });
});
