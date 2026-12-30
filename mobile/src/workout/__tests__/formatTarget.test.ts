import { describe, expect, it } from "@jest/globals";
import { eachSideSeconds, formatRest, formatSeconds, formatTarget } from "../formatTarget";

describe("formatTarget", () => {
  it("formats a rep range with rest", () => {
    expect(formatTarget("reps", 3, 6, 8, 180)).toBe("3 × 6–8 · rest 3 min");
  });
  it("formats a single target, seconds and odd rest", () => {
    expect(formatTarget("time", 4, 20, 20, 90)).toBe("4 × 20 s · rest 1:30");
  });
  it("formats duration in minutes and no targets", () => {
    expect(formatTarget("duration", 1, 30, null, null)).toBe("1 × 30 min");
    expect(formatTarget("reps", 3, null, null, null)).toBe("3 sets");
    expect(formatTarget("duration", 1, null, null, null)).toBe("1 set");
  });
  it("reads a max of 999 as max", () => {
    expect(formatTarget("reps", 3, 8, 999, 120)).toBe("3 × 8–max · rest 2 min");
    expect(formatTarget("reps", 3, null, 999, null)).toBe("3 × max");
    expect(formatTarget("time", 3, 30, 999, null)).toBe("3 × 30 s–max");
    expect(formatTarget("time", 2, 90, 999, null)).toBe("2 × 1:30–max");
    expect(formatTarget("time", 2, null, 999, null)).toBe("2 × max");
  });
});

describe("formatRest", () => {
  it("uses minutes when whole, m:ss otherwise", () => {
    expect(formatRest(120)).toBe("2 min");
    expect(formatRest(45)).toBe("0:45");
  });
});

describe("formatSeconds", () => {
  it("keeps short holds in seconds and long ones in minutes", () => {
    expect(formatSeconds(45)).toBe("45 s");
    expect(formatSeconds(300)).toBe("5 min");
    expect(formatSeconds(90)).toBe("1:30");
  });
});

describe("formatTarget for long holds", () => {
  it("shows minutes instead of hundreds of seconds", () => {
    expect(formatTarget("time", 1, 300, null, null)).toBe("1 × 5 min");
    expect(formatTarget("time", 3, 60, 90, null)).toBe("3 × 1:00–1:30");
  });
});

describe("formatTarget with kg", () => {
  it("adds added kg for bodyweight and plain kg for weighted", () => {
    expect(formatTarget("reps", 3, 6, 8, 180, { kg: 20, style: "bodyweight" })).toBe(
      "3 × 6–8 · +20 kg · rest 3 min"
    );
    expect(formatTarget("reps", 3, null, null, null, { kg: 12.5, style: "external" })).toBe(
      "3 sets · 12.5 kg"
    );
    expect(formatTarget("reps", 3, 5, 5, null, { kg: null, style: "external" })).toBe("3 × 5");
  });
});

describe("formatTarget with a kg per set", () => {
  it("joins the kg of each set", () => {
    expect(
      formatTarget("reps", 3, 6, 8, null, { kg: 10, style: "bodyweight", perSet: "[10,12.5,15]" })
    ).toBe("3 × 6–8 · +10/12.5/15 kg");
  });
});

describe("formatTarget for a distance", () => {
  it("shows one run's km without a set count", () => {
    expect(formatTarget("distance", 1, 5000, null, null)).toBe("5 km");
  });

  it("shows intervals with their count", () => {
    expect(formatTarget("distance", 4, 400, null, 90)).toBe("4 × 0.4 km · rest 1:30");
  });

  it("reads as one run without a target", () => {
    expect(formatTarget("distance", 1, null, null, null)).toBe("1 run");
  });
});

describe("formatTarget with bands", () => {
  const bandNames = new Map([
    ["g", "Green band"],
    ["r", "Red band"],
  ]);

  it("shows the planned bands after the kg", () => {
    expect(
      formatTarget("reps", 3, 6, 8, 180, {
        kg: 5,
        style: "bodyweight",
        bands: '[["g"]]',
        bandNames,
      })
    ).toBe("3 × 6–8 · +5 kg · Green band · rest 3 min");
  });

  it("shows each set's bands when they differ", () => {
    expect(
      formatTarget("reps", 3, 5, 5, null, {
        kg: null,
        style: "bodyweight",
        bands: '[["g"],["r"],[]]',
        bandNames,
      })
    ).toBe("3 × 5 · Green band, Red band, none");
  });

  it("leaves bands out without names to show", () => {
    expect(
      formatTarget("reps", 3, 5, 5, null, { kg: null, style: "bodyweight", bands: '[["g"]]' })
    ).toBe("3 × 5");
  });

  it("a timed per-side row reads each side, as its set rows do: its seconds are the total", () => {
    expect(formatTarget("time", 1, 60, 60, null, undefined, true)).toBe("1 × 30 s each side");
    expect(formatTarget("time", 2, 60, 90, null, undefined, true)).toBe("2 × 30–45 s each side");
    expect(formatTarget("time", 3, 40, 40, null, undefined, false)).toBe("3 × 40 s");
  });

  it("gives an odd total's extra second to the left side, as the timer splits it", () =>
    expect(formatTarget("time", 1, 45, 45, null, undefined, true)).toBe("1 × 23 s each side"));
});

describe("eachSideSeconds", () => {
  it("halves a timed per-side row's total, the left side taking the odd second", () => {
    expect(eachSideSeconds(60)).toBe(30);
    expect(eachSideSeconds(45)).toBe(23);
  });
});
