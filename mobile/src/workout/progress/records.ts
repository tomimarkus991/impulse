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
  /** The workout's finish, for the tab dot (spec 2.2) */
  finishedAt?: string | null;
  /** The best this PR beat, before it was overwritten: pr and no_band only (spec 2.4) */
  prev?: { best: Best; at: string };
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

/** The old best of one kind with its date; none when the exercise had no value of that kind */
const prevOf = (before: Best | undefined, kind: PrKind): ProgressEvent["prev"] => {
  if (!before) return undefined;
  const v = before[kind];
  if (!v) return undefined;
  const at = "none" in v ? v.since : v.at;
  return { best: before, at };
};

const HIDE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * PR and first events, newest first, and each exercise's bests (spec 2.2, 2.3). `sets` are
 * working sets oldest first. An exercise's sets of one workout are judged together against
 * earlier workouts, and give at most one event: its best set. Firsts within 14 days of
 * `firstWorkoutAt` (the oldest finished workout that isn't a log result) are hidden: they mark
 * when logging started.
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

  // One session = one exercise's sets in one workout, in time order
  const sessions = new Map<string, ProgressSet[]>();
  for (const s of sorted) {
    const key = `${s.exerciseId}\u0000${s.workoutId}`;
    sessions.set(key, [...(sessions.get(key) ?? []), s]);
  }

  for (const group of sessions.values()) {
    const { exerciseId, startedAt } = group[0];
    const all = group.map(s => ({ s, v: setValues(s.segments, bands) }));
    type Item = (typeof all)[number];
    // The session's best set by a value: the first one that holds it
    const top = (value: (x: Item) => number | null, better: (a: number, b: number) => boolean) =>
      all.reduce<Item | null>((acc, x) => {
        const n = value(x);
        return n != null && (acc == null || better(n, value(acc)!)) ? x : acc;
      }, null);
    const more = (a: number, b: number) => a > b;
    const tops: Record<PrKind, Item | null> = {
      load: top(x => x.v.kg, more),
      reps: top(x => x.v.reps, more),
      band: top(
        x => x.v.assist,
        (a, b) => a < b
      ),
      hold: top(x => x.v.seconds, more),
    };

    const prev = best.get(exerciseId);
    // A copy of the bests as they were before this session, for the event's "was …" line
    const before: Best | undefined = prev ? { ...prev } : undefined;
    const b: Best = prev ?? { lastTrained: startedAt };
    b.lastTrained = startedAt;
    const kinds: PrKind[] = [];

    const load = tops.load;
    if (load) {
      const kg = load.v.kg!;
      if (b.load && kg > b.load.kg) kinds.push("load");
      if (!b.load || kg > b.load.kg) {
        const at = load.s.segments.find(g => g.kind === "full" && g.loadKg === kg);
        b.load = { kg, reps: at?.reps ?? null, seconds: at?.seconds ?? null, at: startedAt };
      }
    }
    const reps = tops.reps?.v.reps;
    if (reps != null) {
      if (b.reps && reps > b.reps.reps) kinds.push("reps");
      if (!b.reps || reps > b.reps.reps) b.reps = { reps, at: startedAt };
    }
    // NO BAND: every earlier workout used a band, and this one has a set without
    const noBandSet = all.find(x => x.v.noBand) ?? null;
    const hadBandOnly = !!b.band && !("none" in b.band) && !b.hadNoBand;
    const noBandFirst = hadBandOnly && noBandSet != null;
    if (noBandSet) b.hadNoBand = true;
    if (noBandFirst) b.band = { none: true, since: startedAt };
    else if (tops.band && !(b.band && "none" in b.band)) {
      const { assist, bandIds } = tops.band.v;
      const cur = b.band as { assist: number } | undefined;
      if (cur && assist! < cur.assist) kinds.push("band");
      if (!cur || assist! < cur.assist) b.band = { assist: assist!, bandIds, at: startedAt };
    }
    const hold = tops.hold?.v.seconds;
    if (hold != null) {
      if (b.hold && hold > b.hold.seconds) kinds.push("hold");
      if (!b.hold || hold > b.hold.seconds) b.hold = { seconds: hold, at: startedAt };
    }

    const ordered = PR_ORDER.filter(k => kinds.includes(k));
    if (ordered.length) {
      b.lastPrAt = startedAt;
      b.lastPrKind = ordered[0];
    }
    best.set(exerciseId, b);

    const base = ({ s, v }: Item) => ({
      exerciseId,
      workoutId: s.workoutId,
      setId: s.setId,
      startedAt,
      finishedAt: s.finishedAt ?? null,
      source: s.source,
      values: v,
      segments: s.segments,
    });
    const hidden = Date.parse(startedAt) < hideUntil;
    if (!prev) {
      if (!hidden) events.push({ ...base(all[0]), type: "first" });
    } else if (noBandFirst) {
      if (!hidden)
        events.push({ ...base(noBandSet!), type: "no_band", prev: prevOf(before, "band") });
    } else if (ordered.length) {
      events.push({
        ...base(tops[ordered[0]]!),
        type: "pr",
        kind: ordered[0],
        kinds: ordered,
        prev: prevOf(before, ordered[0]),
      });
    }
  }
  return { events: events.reverse(), best };
};

let shared: {
  sets: ProgressSet[];
  equipment: readonly BandInfo[];
  firstWorkoutAt: string | null;
  result: ReturnType<typeof records>;
} | null = null;

/**
 * records() over the cached history loads, computed once per new load and shared by the tab bar's
 * New PR state and the Progress tab: the same arrays back give the same result without a rerun.
 * Bodyweight doesn't count toward any record, so the sets can be as loaded (not filled).
 */
export const sharedRecords = (
  sets: ProgressSet[],
  equipment: readonly BandInfo[],
  firstWorkoutAt: string | null
) => {
  if (
    shared &&
    shared.sets === sets &&
    shared.equipment === equipment &&
    shared.firstWorkoutAt === firstWorkoutAt
  )
    return shared.result;
  const bands = new Map<string, BandInfo>(
    equipment.map(b => [
      b.id,
      { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength },
    ])
  );
  shared = { sets, equipment, firstWorkoutAt, result: records(sets, bands, firstWorkoutAt) };
  return shared.result;
};
