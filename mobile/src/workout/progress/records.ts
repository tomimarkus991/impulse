import { setValues } from "./assist";
import type { BandInfo, ProgressSet, SetValues } from "./types";

export type PrKind = "load" | "reps" | "band" | "hold";
/** Spec 2.2's table order: the headline of a set that beats several */
export const PR_ORDER: PrKind[] = ["load", "reps", "band", "hold"];

export type ProgressEvent = {
  type: "pr" | "first" | "no_band";
  /** The headline PR kind; pr only */
  kind?: PrKind;
  kinds?: PrKind[];
  exerciseId: string;
  workoutId: string;
  setId: string;
  startedAt: string;
  source: ProgressSet["source"];
  values: SetValues;
  segments: ProgressSet["segments"];
};

export type Best = {
  load?: { kg: number; reps: number | null; seconds: number | null; at: string };
  reps?: { reps: number; at: string };
  band?: { assist: number; bandIds: string[]; at: string } | { none: true; since: string };
  hold?: { seconds: number; at: string };
  /** The newest PR's date, for the list's 7-day tag and the yellow card */
  lastPrAt?: string;
  lastPrKind?: PrKind;
  lastTrained: string;
  /** An earlier set had no band, so a later no-band set isn't a NO BAND first */
  hadNoBand?: boolean;
};

const HIDE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * PR and first events, newest first, and each exercise's bests (spec 2.2, 2.3). `sets` are
 * working sets oldest first. Firsts within 14 days of `firstWorkoutAt` (the oldest finished
 * workout that isn't a log result) are hidden: they mark when logging started.
 */
export const records = (
  sets: ProgressSet[],
  bands: Map<string, BandInfo>,
  firstWorkoutAt: string | null
) => {
  const best = new Map<string, Best>();
  const events: ProgressEvent[] = [];
  const hideUntil = firstWorkoutAt ? Date.parse(firstWorkoutAt) + HIDE_MS : -Infinity;
  const sorted = [...sets].sort((a, b) => a.startedAt.localeCompare(b.startedAt));

  for (const s of sorted) {
    const v = setValues(s.segments, bands);
    const prev = best.get(s.exerciseId);
    const b: Best = prev ?? { lastTrained: s.startedAt };
    b.lastTrained = s.startedAt;
    const kinds: PrKind[] = [];

    if (v.kg != null) {
      if (b.load && v.kg > b.load.kg) kinds.push("load");
      if (!b.load || v.kg > b.load.kg) {
        const at = s.segments.find(g => g.kind === "full" && g.loadKg === v.kg);
        b.load = { kg: v.kg, reps: at?.reps ?? null, seconds: at?.seconds ?? null, at: s.startedAt };
      }
    }
    if (v.reps != null) {
      if (b.reps && v.reps > b.reps.reps) kinds.push("reps");
      if (!b.reps || v.reps > b.reps.reps) b.reps = { reps: v.reps, at: s.startedAt };
    }
    // NO BAND: every earlier set used a band, and this one has a set without
    const hadBandOnly = !!b.band && !("none" in b.band) && !b.hadNoBand;
    const noBandFirst = hadBandOnly && v.noBand;
    if (v.noBand) b.hadNoBand = true;
    if (noBandFirst) b.band = { none: true, since: s.startedAt };
    else if (v.assist != null && !(b.band && "none" in b.band)) {
      const cur = b.band as { assist: number } | undefined;
      if (cur && v.assist < cur.assist) kinds.push("band");
      if (!cur || v.assist < cur.assist)
        b.band = { assist: v.assist, bandIds: v.bandIds, at: s.startedAt };
    }
    if (v.seconds != null) {
      if (b.hold && v.seconds > b.hold.seconds) kinds.push("hold");
      if (!b.hold || v.seconds > b.hold.seconds) b.hold = { seconds: v.seconds, at: s.startedAt };
    }

    const ordered = PR_ORDER.filter(k => kinds.includes(k));
    if (ordered.length) {
      b.lastPrAt = s.startedAt;
      b.lastPrKind = ordered[0];
    }
    best.set(s.exerciseId, b);

    const base = {
      exerciseId: s.exerciseId,
      workoutId: s.workoutId,
      setId: s.setId,
      startedAt: s.startedAt,
      source: s.source,
      values: v,
      segments: s.segments,
    };
    const hidden = Date.parse(s.startedAt) < hideUntil;
    if (!prev) {
      if (!hidden) events.push({ ...base, type: "first" });
    } else if (noBandFirst) {
      if (!hidden) events.push({ ...base, type: "no_band" });
    } else if (ordered.length) {
      events.push({ ...base, type: "pr", kind: ordered[0], kinds: ordered });
    }
  }
  return { events: events.reverse(), best };
};
