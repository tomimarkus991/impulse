/**
 * Replays the guardrail rules over a backup, day by day, to check the thresholds against the real
 * history (plan Task 16). Read only: it never writes the backup or the app's database.
 *
 *   cd mobile && npx tsx scripts/guardrailsReplay.ts <backup.json>
 *
 * The input is built the way the app's loaders build it (loadProgressSets, loadIllness,
 * loadGuardrailPain), from the backup as the restore reads it (parseBackup, upgradeBackup). Each
 * day from the first workout to today runs allWarnings at 20:00 local with the history up to then,
 * and prints each warning on the day it appears (again when it returns after a gap).
 */
import { addDays, format, startOfDay } from "date-fns";
import { parseBackup, type Backup } from "../src/backup/backup";
import { upgradeBackup } from "../src/backup/upgradeBackup";
import seed from "../src/db/seed/exercises.json";
import type { BandUse, ExerciseKind, LoadStyle } from "../src/db/types";
import { allWarnings } from "../src/workout/guardrails/index";
import { pastTimes } from "../src/workout/guardrails/pastTimes";
import { comebacks } from "../src/workout/guardrails/rampUp";
import { painExercises, toPainRow } from "../src/workout/guardrails/storeHelpers";
import type { GuardrailInput, PainRow, Rule, Warning } from "../src/workout/guardrails/types";
import type { Outcome } from "../src/workout/progress/chart";
import type { ProgressExercise, ProgressSet } from "../src/workout/progress/types";
import type { WorkoutSource } from "../src/workout/source";

// The app's tsconfig has no Node types (adding them would change the app's globals), so fs comes
// through metro's typed require; tsx runs the script as CommonJS
const { readFileSync } = require("node:fs") as {
  readFileSync: (path: string, encoding: "utf8") => string;
};

const RULES: Rule[] = ["volume", "rampUp", "droppedOut", "pain", "deload", "empty"];

const ymd = (d: Date) => format(d, "yyyy-MM-dd");

/** loadProgressSets: segments of working sets of finished workouts, in its order */
const progressSets = (b: Backup): ProgressSet[] => {
  const workouts = new Map(b.workouts.map(w => [w.id, w]));
  const cards = new Map(b.workoutExercises.map(e => [e.id, e]));
  const sets = new Map(b.workoutSets.map(s => [s.id, s]));
  const rows = b.workoutSetSegments.flatMap(seg => {
    const set = sets.get(seg.workoutSetId);
    const card = set && cards.get(set.workoutExerciseId);
    const w = card && workouts.get(card.workoutId);
    if (!set || !card || !w) return [];
    if (w.status !== "finished" || set.warmup || card.section === "warmup" || set.skipped)
      return [];
    return [{ seg, set, card, w }];
  });
  rows.sort(
    (a, b) =>
      a.w.startedAt.localeCompare(b.w.startedAt) ||
      a.card.position - b.card.position ||
      a.set.position - b.set.position ||
      a.seg.position - b.seg.position
  );
  const out = new Map<string, ProgressSet>();
  for (const { seg, set, card, w } of rows) {
    const p = out.get(set.id) ?? {
      setId: set.id,
      workoutId: w.id,
      exerciseId: card.exerciseId,
      startedAt: w.startedAt,
      completedAt: set.completedAt,
      source: w.source as WorkoutSource,
      bodyweightKg: w.bodyweightKg,
      tags: set.tags,
      restSec: set.restSec,
      readiness: w.readiness,
      rpe: w.rpe,
      segments: [],
    };
    p.segments.push({
      kind: seg.kind as ProgressSet["segments"][number]["kind"],
      side: seg.side as ProgressSet["segments"][number]["side"],
      reps: seg.reps,
      seconds: seg.seconds,
      loadKg: seg.loadKg,
      bands: JSON.parse(seg.bands) as BandUse[],
    });
    out.set(set.id, p);
  }
  return [...out.values()];
};

/** loadWarmupLastDone's rows: sets (not skipped) in a warm-up section of finished workouts */
const warmupSets = (b: Backup) => {
  const workouts = new Map(b.workouts.map(w => [w.id, w]));
  const cards = new Map(b.workoutExercises.map(e => [e.id, e]));
  return b.workoutSets.flatMap(set => {
    const card = cards.get(set.workoutExerciseId);
    const w = card && workouts.get(card.workoutId);
    if (!card || !w || w.status !== "finished" || card.section !== "warmup" || set.skipped)
      return [];
    return [{ exerciseId: card.exerciseId, at: Date.parse(w.startedAt) }];
  });
};

/** loadIllness */
const illness = (b: Backup): Outcome[] =>
  b.workouts
    .filter(w => w.status === "sick" || w.status === "injured")
    .map(w => ({
      startedAt: w.startedAt,
      status: w.status as Outcome["status"],
      note: w.note,
      finishedAt: w.finishedAt,
    }));

/** loadGuardrailPain: pain joined to its set's card (and the set's own step) or skipped card */
const painRows = (b: Backup): PainRow[] => {
  const cards = new Map(b.workoutExercises.map(e => [e.id, e]));
  const sets = new Map(b.workoutSets.map(s => [s.id, s]));
  const logs = new Map(b.bodyLogs.map(l => [l.id, l]));
  return b.pain
    .filter(p => logs.get(p.logId ?? "")?.status !== "gone")
    .map(p => {
      const set = p.setId ? sets.get(p.setId) : undefined;
      const setCard = set ? cards.get(set.workoutExerciseId) : undefined;
      const skipCard = p.workoutExerciseId ? cards.get(p.workoutExerciseId) : undefined;
      return toPainRow(
        p,
        painExercises({
          setExerciseId: set?.exerciseId ?? null,
          setCardExerciseId: setCard?.exerciseId ?? null,
          skipCardExerciseId: skipCard?.exerciseId ?? null,
        }),
        logs.get(p.logId ?? "") ?? null
      );
    });
};

/** useGuardrails' exercise map; a v1 file has none, so the restore's seeded library stands in */
const exerciseMap = (b: Backup) => {
  const rows =
    b.sourceVersion === 1
      ? seed.map(e => ({ ...e, image: null, progressions: null, archived: false }))
      : b.exercises;
  return new Map(
    rows.map((e): [string, ProgressExercise] => [
      e.id,
      {
        id: e.id,
        name: e.name,
        pattern: e.pattern,
        kind: e.kind as ExerciseKind,
        perSide: e.perSide,
        loadStyle: e.loadStyle as LoadStyle,
        image: e.image,
        progressions: e.progressions,
        archived: e.archived,
      },
    ])
  );
};

let warmups: { exerciseId: string; at: number }[] = [];

/** The history as the app saw it at `now` */
const asOf = (full: GuardrailInput, now: Date): GuardrailInput => {
  const t = now.getTime();
  const day = ymd(now);
  const warmupLast = new Map<string, number>();
  for (const x of warmups)
    if (x.at <= t && x.at > (warmupLast.get(x.exerciseId) ?? -1))
      warmupLast.set(x.exerciseId, x.at);
  return {
    warmupLast,
    ...full,
    sets: full.sets.filter(s => Date.parse(s.startedAt) <= t),
    outcomes: full.outcomes.filter(o => Date.parse(o.startedAt) <= t),
    pain: full.pain.filter(p => p.date <= day),
    now,
  };
};

const main = () => {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: npx tsx scripts/guardrailsReplay.ts <backup.json>");
    process.exit(1);
  }
  let n = 0;
  const backup = upgradeBackup(parseBackup(readFileSync(path, "utf8")), () => `replay-${++n}`);

  console.log(`Backup version ${backup.sourceVersion}, exported ${backup.exportedAt}`);
  const perYear = new Map<string, Map<string, number>>();
  for (const w of backup.workouts) {
    const year = w.startedAt.slice(0, 4);
    const key = `${w.status}/${w.source}`;
    const m = perYear.get(year) ?? new Map<string, number>();
    m.set(key, (m.get(key) ?? 0) + 1);
    perYear.set(year, m);
  }
  console.log(`Workouts per year (status/source): ${backup.workouts.length} in all`);
  for (const [year, m] of [...perYear].sort())
    console.log(
      `  ${year}  ${[...m]
        .sort()
        .map(([k, c]) => `${k} ${c}`)
        .join(", ")}`
    );

  const today = new Date();
  warmups = warmupSets(backup);
  const full: GuardrailInput = {
    sets: progressSets(backup),
    exercises: exerciseMap(backup),
    outcomes: illness(backup),
    pain: painRows(backup),
    now: today,
  };
  console.log(
    `Input: ${full.sets.length} working sets, ${full.outcomes.length} sick/injured days, ` +
      `${full.pain.length} pain rows`
  );
  if (!backup.workouts.length) {
    console.log("No workouts in this backup: nothing to replay.");
    return;
  }

  const first = backup.workouts.reduce((m, w) => (w.startedAt < m ? w.startedAt : m), "9999");
  console.log("");
  const fired = new Map<Rule, number>(RULES.map(r => [r, 0]));
  let live = new Map<string, Warning>();
  let last = today;
  for (let d = startOfDay(new Date(first)); d <= today; d = addDays(d, 1)) {
    const now = new Date(d);
    now.setHours(20, 0, 0, 0);
    last = now;
    const warnings = allWarnings(asOf(full, now));
    for (const w of warnings) {
      if (live.has(w.key)) continue;
      fired.set(w.rule, (fired.get(w.rule) ?? 0) + 1);
      console.log(`${ymd(now)}  ${w.severity.padEnd(5)}  ${w.title} — ${w.reason}`);
    }
    live = new Map(warnings.map(w => [w.key, w]));
  }

  console.log("\nFirings per rule:");
  for (const [rule, count] of fired) console.log(`  ${rule.padEnd(10)} ${count}`);

  const end = asOf(full, last);
  const backs = comebacks(end);
  console.log(
    `\nComebacks: ${backs.length}, ${backs.filter(c => c.full).length} back at full volume, ` +
      `${backs.filter(c => c.wrong).length} went wrong`
  );

  console.log(`\nPast times for the warnings live on ${ymd(last)}:`);
  if (!live.size) console.log("  none");
  for (const w of live.values()) {
    const p = pastTimes(w.rule, w.key, end);
    console.log(`  ${w.rule} ${w.key}: ${p.count} times, ${p.wrong.length} went wrong`);
    for (const x of p.wrong) console.log(`    ${x.date}  ${x.before} → ${x.outcome}`);
  }
};

main();
