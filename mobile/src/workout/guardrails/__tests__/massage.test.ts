import { describe, expect, it } from "@jest/globals";
import { MUSCLES } from "../../../db/types";
import { allWarnings } from "../index";
import { massageWarnings } from "../massage";
import { painWarnings } from "../pain";
import type { GuardrailInput, PainRow } from "../types";

const NOW = new Date(2025, 11, 10, 8); // Wed 10 Dec
const inp = (pain: PainRow[]): GuardrailInput => ({
  sets: [],
  exercises: new Map(),
  outcomes: [],
  pain,
  now: NOW,
});
const area = (
  part: string,
  {
    date = "2025-12-09",
    logId = "m1",
    type = "deep_tissue",
    intensity = 3,
    kind = "muscle",
    side = null,
  }: {
    date?: string;
    logId?: string;
    type?: string | null;
    intensity?: number | null;
    kind?: "muscle" | "joint";
    side?: "left" | "right" | null;
  } = {}
): PainRow => ({
  date,
  kind,
  part,
  side,
  score: 0,
  reason: "massage",
  workoutId: null,
  exerciseId: null,
  ongoing: false,
  cause: null,
  gone: true,
  logId,
  massage: { type, intensity },
});

describe("massageWarnings", () => {
  it("warns once per deep-tissue massage from yesterday, naming its regions", () => {
    expect(
      massageWarnings(
        inp([area("traps"), area("upper_back"), area("trapezius_neck", { kind: "joint" })])
      )
    ).toEqual([
      {
        rule: "massage",
        key: "massage:m1",
        severity: "amber",
        subject: "Massage",
        title: "Deep-tissue massage yesterday · traps, upper back",
        reason: "Deep tissue · intensity 3",
        level: 3,
        fix: {
          kind: "skip",
          exerciseIds: [],
          spot: { kind: "muscle", part: "traps", side: null },
        },
        spot: { kind: "muscle", part: "traps", side: null },
        regions: ["traps", "upper_back"],
        startOnly: true,
        massage: {
          type: "deep_tissue",
          intensity: 3,
          areas: "traps, upper back",
          when: "yesterday",
        },
      },
    ]);
  });

  it("warns for a massage today too", () => {
    expect(massageWarnings(inp([area("quads", { date: "2025-12-10" })]))[0].title).toBe(
      "Deep-tissue massage today · quads"
    );
  });

  it("warns for any type at intensity 4 or 5", () => {
    const [w] = massageWarnings(inp([area("calves", { type: "sports", intensity: 4 })]));
    expect([w.title, w.reason, w.level]).toEqual([
      "Sports massage yesterday · calves",
      "Sports · intensity 4",
      4,
    ]);
    expect(massageWarnings(inp([area("calves", { type: "relaxing", intensity: 5 })]))).toHaveLength(
      1
    );
  });

  it("stays quiet for relaxing and sports at 1-3", () => {
    const rows = [1, 2, 3].flatMap(n => [
      area("quads", { logId: `r${n}`, type: "relaxing", intensity: n }),
      area("quads", { logId: `s${n}`, type: "sports", intensity: n }),
    ]);
    expect(massageWarnings(inp(rows))).toEqual([]);
  });

  it("forgets a massage from 2 days ago, and one dated ahead", () => {
    expect(
      massageWarnings(
        inp([
          area("quads", { date: "2025-12-08" }),
          area("quads", { date: "2025-12-11", logId: "m2" }),
        ])
      )
    ).toEqual([]);
  });

  it("gives each massage log its own warning", () => {
    const ws = massageWarnings(
      inp([area("quads"), area("chest", { logId: "m2", date: "2025-12-10" })])
    );
    expect(ws.map(w => w.key)).toEqual(["massage:m1", "massage:m2"]);
  });

  it("says full body for every muscle, and shortens a long list", () => {
    expect(massageWarnings(inp(MUSCLES.map(m => area(m))))[0].title).toBe(
      "Deep-tissue massage yesterday · full body"
    );
    expect(
      massageWarnings(inp(["chest", "biceps", "triceps", "forearms", "quads"].map(m => area(m))))[0]
        .title
    ).toBe("Deep-tissue massage yesterday · chest, biceps, triceps +2 more");
  });

  it("names a massage without a type plainly", () => {
    expect(massageWarnings(inp([area("glutes", { type: null, intensity: 5 })]))[0].title).toBe(
      "Massage yesterday · glutes"
    );
  });

  it("is not pain: the pain rule ignores massaged areas", () => {
    expect(painWarnings(inp([area("traps", { date: "2025-12-10" })]))).toEqual([]);
  });

  it("is part of allWarnings", () => {
    expect(allWarnings(inp([area("traps")])).map(w => w.rule)).toContain("massage");
  });
});
