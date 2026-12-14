import { describe, expect, it } from "@jest/globals";
import { changeSinceLast, measuredCm, pumpStatus, readingsApart, type SiteEntry } from "../rules";

const at = (iso: string) => new Date(iso);

describe("pumpStatus", () => {
  const now = at("2026-12-14T12:00:00.000Z");
  it("is pumped at 23 h 59 m", () => {
    expect(pumpStatus("2026-12-13T12:01:00.000Z", now)).toEqual({
      pumped: true,
      hours: 23 + 59 / 60,
    });
  });
  it("is not pumped at 24 h", () => {
    expect(pumpStatus("2026-12-13T12:00:00.000Z", now).pumped).toBe(false);
  });
  it("is not pumped with no workout", () => {
    expect(pumpStatus(null, now)).toEqual({ pumped: false, hours: null });
  });
});

describe("measuredCm", () => {
  it("is the first reading alone", () => expect(measuredCm({ cm: 36.5, cm2: null })).toBe(36.5));
  it("is the mean of two, one decimal", () =>
    expect(measuredCm({ cm: 36.5, cm2: 36.8 })).toBe(36.7));
});

describe("readingsApart", () => {
  it("is null within 1.0 cm", () => expect(readingsApart(36.0, 37.0)).toBeNull());
  it("is the gap above 1.0 cm", () => expect(readingsApart(36.0, 37.4)).toBe(1.4));
  it("is null with one reading", () => expect(readingsApart(36.0, null)).toBeNull());
});

describe("changeSinceLast", () => {
  const e = (at: string, cm: number, over: Partial<SiteEntry> = {}): SiteEntry => ({
    at,
    site: "upperArmFlexed",
    side: "left",
    cm,
    cm2: null,
    pumped: false,
    ...over,
  });
  it("is null for a first entry", () => {
    expect(changeSinceLast([e("2026-12-14", 36.5)], "upperArmFlexed", "left")).toBeNull();
  });
  it("skips pumped sessions on both ends", () => {
    const list = [
      e("2026-11-16", 36.0),
      e("2026-12-02", 37.2, { pumped: true }),
      e("2026-12-14", 36.5),
    ];
    expect(changeSinceLast(list, "upperArmFlexed", "left")).toEqual({
      value: 36.5,
      change: 0.5,
      since: "2026-11-16",
    });
  });
  it("keeps left and right apart", () => {
    const list = [e("2026-11-16", 36.0), e("2026-12-14", 36.6, { side: "right" })];
    expect(changeSinceLast(list, "upperArmFlexed", "right")).toBeNull();
  });
  it("uses the mean of two readings", () => {
    const list = [e("2026-11-16", 36.0), e("2026-12-14", 36.4, { cm2: 36.6 })];
    expect(changeSinceLast(list, "upperArmFlexed", "left")?.change).toBe(0.5);
  });
});
