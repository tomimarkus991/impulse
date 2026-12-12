import { parseWeGuardrail } from "./guardrails/actionJson";
import type { WeGuardrail } from "./guardrails/types";
import type { SegmentDraft, SetDraft } from "./types";

/**
 * A lighter take on the workout, so a tired day still gets some training instead of none. Full is
 * the plan; Lighter does half the sets still to do (rounded up) at 70% of the kg (to the nearest step); Minimum does one
 * set per exercise at 50%. A row without kg keeps its reps (or a hold's seconds) on Lighter and
 * halves them on Minimum. Logged sets and the Warm-up section are never changed.
 *
 * The version is kept per exercise in its guardrail JSON (`version`, beside any guardrail fix):
 * plannedSets holds the cut count and `version.plannedSetsBefore` the plan Full gives back. The
 * kg and reps are changed when the rows are drawn (versionRows), like a guardrail's load %.
 */
export type WorkoutVersion = "full" | "lighter" | "minimum";
export type LightVersion = Exclude<WorkoutVersion, "full">;

export const VERSIONS: { value: WorkoutVersion; label: string; rule: string }[] = [
  { value: "full", label: "Full", rule: "As planned" },
  { value: "lighter", label: "Lighter", rule: "Half the sets · 70% load" },
  { value: "minimum", label: "Minimum", rule: "1 set per exercise · 50% load" },
];

/** The kg share, and the reps (or seconds) share of a row without kg */
const RULES: Record<LightVersion, { load: number; count: number }> = {
  lighter: { load: 0.7, count: 1 },
  minimum: { load: 0.5, count: 0.5 },
};

/** A loadable kg step when the exercise has none of its own: a pair of the smallest plates */
export const VERSION_STEP_KG = 2.5;

/** The kg step a version rounds to: the exercise's own, else the library's, else VERSION_STEP_KG */
export const versionStep = (own: number | null, library: number | null) =>
  own ?? library ?? VERSION_STEP_KG;

/** The sets kept of `remaining` still to do */
export const versionSetCount = (remaining: number, version: WorkoutVersion) => {
  if (version === "full" || remaining <= 0) return Math.max(0, remaining);
  return version === "minimum" ? 1 : Math.max(1, Math.ceil(remaining / 2));
};

/** Rounds away float error (55.99999) before rounding to a step */
const clean = (x: number) => Math.round(x * 1e6) / 1e6;

type RowOptions = {
  /** The exercise's kg step; VERSION_STEP_KG when it has none */
  loadStepKg?: number | null;
  /** The load is the implement (a kettlebell), not kg added to bodyweight: it never goes to 0 */
  external?: boolean;
};

const scaleSegment = (s: SegmentDraft, rule: { load: number; count: number }, o: RowOptions) => {
  const kg = s.loadKg ?? 0;
  if (kg > 0) {
    const step = o.loadStepKg && o.loadStepKg > 0 ? o.loadStepKg : VERSION_STEP_KG;
    // Nearest step, so 70% of 10 kg is 7.5 rather than Minimum's 5; never the full kg again
    const steps = clean((kg * rule.load) / step);
    const near = clean(Math.round(steps) * step);
    const next = near < kg ? near : clean(Math.floor(steps) * step);
    if (next > 0) return { ...s, loadKg: next };
    return { ...s, loadKg: o.external ? Math.min(kg, step) : null };
  }
  // A run keeps its distance and time
  if (rule.count === 1 || s.distanceM != null) return s;
  const half = (n: number | null) =>
    n != null && n > 0 ? Math.max(1, Math.ceil(n * rule.count)) : n;
  return { ...s, reps: half(s.reps), seconds: s.reps != null ? s.seconds : half(s.seconds) };
};

/** The rows with the version's kg and reps; the count is left as it is. Warm-ups stay. */
export const versionRows = (
  rows: (SetDraft | null)[],
  version: WorkoutVersion | null | undefined,
  o: RowOptions = {}
): (SetDraft | null)[] => {
  if (!version || version === "full") return rows;
  const rule = RULES[version];
  return rows.map(r =>
    r && !r.warmup ? { ...r, segments: r.segments.map(s => scaleSegment(s, rule, o)) } : r
  );
};

/**
 * One exercise's rows under a version: the first `done` (logged) rows as they are, then the
 * version's share of the rest with its kg and reps.
 */
export const applyVersion = (
  rows: (SetDraft | null)[],
  version: WorkoutVersion,
  o: RowOptions & { done?: number } = {}
): (SetDraft | null)[] => {
  if (version === "full") return rows;
  const done = Math.min(rows.length, o.done ?? 0);
  const left = rows.slice(done, done + versionSetCount(rows.length - done, version));
  return [...rows.slice(0, done), ...versionRows(left, version, o)];
};

type Amount = { value: string; unit: "kg" | "s" | "" };

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/** A row's headline: its kg, else its reps, else a hold's seconds */
const amountOf = (row: SetDraft | null): Amount | null => {
  const s = row?.segments[0];
  if (!s) return null;
  if ((s.loadKg ?? 0) > 0) return { value: fmt(s.loadKg!), unit: "kg" };
  if (s.reps != null) return { value: fmt(s.reps), unit: "" };
  if ((s.seconds ?? 0) > 0) return { value: fmt(s.seconds!), unit: "s" };
  return null;
};

const withUnit = (a: Amount | null) => (a ? (a.unit ? `${a.value} ${a.unit}` : a.value) : "");

export type VersionExercise = {
  name: string;
  section: string;
  status?: string;
  /** Every row as the workout draws it, logged ones first (index = work set number − 1) */
  rows: (SetDraft | null)[];
  /** Work sets logged */
  done?: number;
  loadStepKg?: number | null;
  external?: boolean;
};

type Change = { name: string; before: (SetDraft | null)[]; after: (SetDraft | null)[] };

const changes = (exercises: VersionExercise[], version: WorkoutVersion): Change[] =>
  exercises.flatMap(e => {
    if (e.section === "warmup" || e.status === "skipped") return [];
    const done = e.done ?? 0;
    const before = e.rows.slice(done);
    if (!before.length) return [];
    const o = { loadStepKg: e.loadStepKg, external: e.external };
    return [{ name: e.name, before, after: applyVersion(before, version, o) }];
  });

const hasLoad = (rows: (SetDraft | null)[]) => (rows[0]?.segments[0]?.loadKg ?? 0) > 0;

/**
 * The example under a version's option: the first main-section exercise with kg, else the first
 * main-section one, as "3 × 80 kg" → "2 × 55 kg". Null when nothing is left to do.
 */
export const versionExample = (exercises: VersionExercise[], version: WorkoutVersion) => {
  const main = changes(
    exercises.filter(e => e.section === "main"),
    version
  );
  const pick = main.find(c => hasLoad(c.before)) ?? main[0];
  if (!pick) return null;
  return {
    name: pick.name,
    before: `${pick.before.length} × ${withUnit(amountOf(pick.before[0]))}`,
    after: `${pick.after.length} × ${withUnit(amountOf(pick.after[0]))}`,
  };
};

/**
 * The notification's lines: "Bench press 3 × 80 → 2 × 55 kg" for each exercise outside the
 * Warm-up, up to `max`, then "+N more".
 */
export const versionLines = (exercises: VersionExercise[], version: WorkoutVersion, max = 3) => {
  const all = changes(exercises, version).map(c => {
    const a = amountOf(c.before[0]);
    const b = amountOf(c.after[0]);
    const to =
      a && b && a.unit === b.unit
        ? `${a.value} → ${c.after.length} × ${withUnit(b)}`
        : `${withUnit(a)} → ${c.after.length} × ${withUnit(b)}`;
    return `${c.name} ${c.before.length} × ${to}`.trim();
  });
  return all.length > max ? [...all.slice(0, max), `+${all.length - max} more`] : all;
};

/** A workout_exercise as versionPlan needs it */
export type VersionPlanExercise = {
  id: string;
  section: string;
  status: string;
  plannedSets: number;
  /** Work sets logged */
  done: number;
  /** Last time's work sets: the plan when plannedSets is 0 ("as many as last time") */
  lastCount: number;
  guardrail: string | null;
};

export type VersionUpdate = { weId: string; plannedSets: number; guardrail: WeGuardrail | null };

/** A guardrail JSON that holds only a version: undone, so the guardrail fix lines and Undo pass over it */
const versionOnly = (plannedSets: number): WeGuardrail => ({
  actionIds: [],
  plannedSetsBefore: plannedSets,
  loadPct: null,
  noBump: false,
  added: false,
  skipped: false,
  undone: true,
});

/**
 * What switching to `version` writes: per exercise its new plannedSets and guardrail JSON, and
 * how many planned sets that drops in all (less than 0 when sets come back). The count is always
 * worked out from the plan before any version, with the sets logged so far kept.
 */
export const versionPlan = (exercises: VersionPlanExercise[], version: WorkoutVersion) => {
  const updates: VersionUpdate[] = [];
  let dropped = 0;
  const sets = (n: number, last: number) => (n > 0 ? n : last);
  for (const e of exercises) {
    if (e.section === "warmup" || e.status === "skipped") continue;
    const g = parseWeGuardrail(e.guardrail);
    const before = g?.version ? g.version.plannedSetsBefore : e.plannedSets;
    const now = Math.max(e.done, sets(e.plannedSets, e.lastCount));
    if (version === "full") {
      if (!g?.version) continue;
      const { version: _v, ...rest } = g;
      const keep = rest.actionIds.length || rest.added || rest.skipped;
      updates.push({ weId: e.id, plannedSets: before, guardrail: keep ? rest : null });
      dropped += now - Math.max(e.done, sets(before, e.lastCount));
      continue;
    }
    const remaining = sets(before, e.lastCount) - e.done;
    if (remaining <= 0) continue;
    const plannedSets = e.done + versionSetCount(remaining, version);
    updates.push({
      weId: e.id,
      plannedSets,
      guardrail: {
        ...(g ?? versionOnly(e.plannedSets)),
        version: { kind: version, plannedSetsBefore: before },
      },
    });
    dropped += now - plannedSets;
  }
  return { updates, dropped };
};

/** The workout's version: the one stored on its exercises, Full when none has one */
export const workoutVersion = (
  exercises: { section: string; guardrail: string | null }[]
): WorkoutVersion => {
  for (const e of exercises) {
    if (e.section === "warmup") continue;
    const v = parseWeGuardrail(e.guardrail)?.version;
    if (v) return v.kind;
  }
  return "full";
};
