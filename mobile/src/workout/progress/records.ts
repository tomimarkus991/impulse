import { exerciseSettings } from "../../db/exerciseSettings";
import { compareBySettings, hasAnyValue, type ExerciseSetting, type SetSettings } from "../settings";
import { setValues } from "./assist";
import type { BandInfo, ProgressSet, SetValues } from "./types";

export type PrKind = "load" | "setting" | "reps" | "band" | "hold";
/** Spec 2.2's table order: the headline of a set that beats several */
export const PR_ORDER: PrKind[] = ["load", "setting", "reps", "band", "hold"];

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
  /** The set's settings values (spec 26) */
  settings?: SetSettings | null;
};

export type Best = {
  load?: { kg: number; reps: number | null; seconds: number | null; at: string };
  setting?: { values: SetSettings; reps: number | null; seconds: number | null; at: string };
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
 * when logging started. For an exercise with settings (`settingsOf`), the hardest set by its
 * settings, then reps or seconds, is the "setting" kind; reps and hold count only its sets without
 * setting values (spec 26).
 */
export const records = (
  sets: ProgressSet[],
  bands: Map<string, BandInfo>,
  firstWorkoutAt: string | null,
  settingsOf: Map<string, ExerciseSetting[]> = new Map()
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
    const settings = settingsOf.get(exerciseId) ?? [];
    const ranked = (x: Item) => ({ values: x.s.settings, work: x.v.anyReps ?? x.v.anySeconds });
    // The session's best set by a value: the first one that holds it
    const top = (
      value: (x: Item) => number | null,
      better: (a: number, b: number) => boolean,
      from: Item[] = all
    ) =>
      from.reduce<Item | null>((acc, x) => {
        const n = value(x);
        return n != null && (acc == null || better(n, value(acc)!)) ? x : acc;
      }, null);
    const more = (a: number, b: number) => a > b;
    // Sets without setting values still count for reps and hold; sets with values only for the
    // setting kind
    const bare = all.filter(x => !hasAnyValue(x.s.settings, settings));
    const tops: Record<PrKind, Item | null> = {
      load: top(x => x.v.kg, more),
      setting: settings.length
        ? all.reduce<Item | null>(
            (acc, x) => (acc == null || compareBySettings(ranked(x), ranked(acc), settings) > 0 ? x : acc),
            null
          )
        : null,
      // More reps at an easier notch isn't a record: sets with values count only for the setting kind
      reps: top(x => x.v.reps, more, bare),
      band: top(
        x => x.v.assist,
        (a, b) => a < b
      ),
      hold: top(x => x.v.seconds, more, bare),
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
    // A set without values doesn't count for the best (spec 26)
    const st = tops.setting && hasAnyValue(tops.setting.s.settings, settings) ? tops.setting : null;
    if (st) {
      const cur = b.setting && { values: b.setting.values, work: b.setting.reps ?? b.setting.seconds };
      const beats = !cur || compareBySettings(ranked(st), cur, settings) > 0;
      if (cur && beats) kinds.push("setting");
      if (beats)
        b.setting = {
          values: st.s.settings ?? {},
          reps: st.v.anyReps,
          seconds: st.v.anyReps == null ? st.v.anySeconds : null,
          at: startedAt,
        };
    }
    const reps = tops.reps?.v.reps;
    if (reps != null) {
      if (b.reps && reps > b.reps.reps) kinds.push("reps");
      if (!b.reps || reps > b.reps.reps) b.reps = { reps, at: startedAt };
    }
    // NO BAND first: every earlier workout used a band, and this one has a set without
    const noBandSet = all.find(x => x.v.noBand) ?? null;
    const hadBandOnly = !!b.band && !("none" in b.band) && !b.hadNoBand;
    const noBandFirst = hadBandOnly && noBandSet != null;
    if (noBandSet) b.hadNoBand = true;
    // A no-band set after banded ones makes the best No band; the event is only for noBandFirst
    if (noBandSet && b.band && !("none" in b.band)) b.band = { none: true, since: startedAt };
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
      settings: s.settings,
    });
    const hidden = Date.parse(startedAt) < hideUntil;
    if (!prev) {
      // With settings, the first time shows its hardest set, so it reads like the best
      if (!hidden) events.push({ ...base(st ?? all[0]), type: "first" });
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

// A literal `[]` default would be a new array on each call and break the cache's === check
const NO_EXERCISES: readonly { id: string; settings: string | null }[] = [];

let shared: {
  sets: ProgressSet[];
  equipment: readonly BandInfo[];
  firstWorkoutAt: string | null;
  exercises: readonly { id: string; settings: string | null }[];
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
  firstWorkoutAt: string | null,
  exercises: readonly { id: string; settings: string | null }[] = NO_EXERCISES
) => {
  if (
    shared &&
    shared.sets === sets &&
    shared.equipment === equipment &&
    shared.firstWorkoutAt === firstWorkoutAt &&
    shared.exercises === exercises
  )
    return shared.result;
  const bands = new Map<string, BandInfo>(
    equipment.map(b => [
      b.id,
      { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength },
    ])
  );
  const settingsOf = new Map(
    exercises.flatMap(e => {
      const s = exerciseSettings(e);
      return s.length ? [[e.id, s] as const] : [];
    })
  );
  shared = {
    sets,
    equipment,
    firstWorkoutAt,
    exercises,
    result: records(sets, bands, firstWorkoutAt, settingsOf),
  };
  return shared.result;
};
