import { addDays, differenceInCalendarDays, format } from "date-fns";
import { OLD_PAIN_DAYS, cap, spotLabel } from "./guardrails/pain";
import { regionOf } from "./guardrails/regions";
import { AREA_LABEL, MUSCLE_LABEL } from "./labels";
import { fromYmd, ymd } from "./guardrails/history";
import type { PainRow } from "./guardrails/types";
import type { PainSpot } from "./setTags";

/** The offer's "… work loads tendons" word, from the exercise's name */
export const tendonWork = (name: string) =>
  /wrist/i.test(name)
    ? "Wrist"
    : /finger|false-grip/i.test(name)
      ? "Finger"
      : /planche push/i.test(name)
        ? "Planche"
        : "Straight arm";

/** Clean sessions at a load before the next step (spec: Status) */
export const CLEAN_SESSIONS = 6;
/** The card's hint on a planned exercise, and why (a tap on the hint) */
export const STOP_SHORT = "Stop 2–3 reps short";
export const STOP_SHORT_WHY =
  "Tendons adapt slower than muscles, so this plan raises the load in small steps. A set taken to " +
  "failure is where form slips and the tendon takes the most strain. Stopping 2–3 reps short still " +
  "trains it, and keeps the session clean. A missed rep, a failed tag or a set with 0 left holds the next step. Only " +
  "this exercise's own sets count, so going hard on other exercises doesn't hold it.";
/** Days pain must be quiet before the after-pain offer */
export const PAIN_QUIET_DAYS = 7;
const BAD_TAGS = ["pain", "badForm", "failed"];

export type LoadPlan = {
  id: string;
  exerciseId: string;
  loadKg: number;
  targetKg: number;
  stepKg: number;
  weeksPerStep: number;
  /** Local day the current load began, yyyy-MM-dd */
  loadSince: string;
};

/** One finished workout's work sets of the plan's exercise, as cleanSession needs them */
export type PlanSession = {
  workoutId: string;
  /** Local day, yyyy-MM-dd */
  date: string;
  rpe: number | null;
  targetMin: number | null;
  /** Work sets (no warm-ups, no skipped): the heaviest kg, reps reached (seconds for a hold), tags, and the "how many more" answer (null when unanswered) */
  sets: { loadKg: number; reached: number; tags: string[]; reserve?: number | null }[];
};

export type PlanStatus = {
  kind: "due" | "held" | "waiting" | "done";
  /** Whole weeks since countFrom, capped at weeksPerStep */
  weeksDone: number;
  /** Clean sessions on or after countFrom */
  cleanSessions: number;
  countFrom: string;
  /** Held only: "Left elbow pain logged on Dec 20" */
  reason?: string;
};

export type PlanOffer = { kind: "flag" } | { kind: "pain"; spot: string };

/** The regions a plan watches: joints and primary muscles (secondary muscles are too loose) */
export const planRegions = ({
  areas,
  muscles,
}: {
  areas: string[];
  /** secondary is accepted (a full muscles object) but ignored */
  muscles: { primary: string[]; secondary?: string[] };
}) => [
  ...new Set([
    ...areas.map(part => regionOf({ kind: "joint", part })),
    ...muscles.primary.map(part => regionOf({ kind: "muscle", part })),
  ]),
];

const isPain = (r: PainRow) => (r.reason == null || r.reason === "pain") && r.score > 0;
/** A pain spot's label, a muscle whose region is a joint by the joint: "left shoulder", not "left shoulders" */
const painLabel = (r: PainRow) =>
  spotLabel(
    (r.kind === "muscle" && regionOf(r) !== r.part
      ? { ...r, kind: "joint", part: regionOf(r) }
      : r) as PainSpot
  );

const matches = (r: PainRow, regions: string[]) => isPain(r) && regions.includes(regionOf(r));
/** The day a pain row counts on: an ongoing log's is today, a gone log's its goneOn */
const painDay = (r: PainRow, today: string) =>
  r.ongoing ? today : r.gone && r.goneOn ? r.goneOn : r.date;

/** The days matching pain counts on, sorted, without repeats */
export const painDays = (pain: PainRow[], regions: string[], today: string) =>
  [...new Set(pain.filter(r => matches(r, regions)).map(r => painDay(r, today)))].sort();

/** The latest matching pain row by its day, for naming it */
const latestPain = (pain: PainRow[], regions: string[], today: string) =>
  pain
    .filter(r => matches(r, regions))
    .sort((a, b) => painDay(a, today).localeCompare(painDay(b, today)))
    .at(-1);

const tagBase = (t: string) => t.split(":")[0];

/** A session at the plan's load with every rep and no bad tags: only the exercise's own sets count */
export const cleanSession = (s: PlanSession, loadKg: number) => {
  const atLoad = s.sets.filter(x => x.loadKg >= loadKg);
  if (!atLoad.length) return false;
  if (s.targetMin != null && atLoad.some(x => x.reached < s.targetMin!)) return false;
  // A set with nothing left (spec 33) holds the step like a failed tag, at any load
  return !s.sets.some(x => x.reserve === 0 || x.tags.some(t => BAD_TAGS.includes(tagBase(t))));
};

export const planStatus = (
  plan: LoadPlan,
  sessions: PlanSession[],
  pain: PainRow[],
  regions: string[],
  today: string
): PlanStatus => {
  const days = painDays(pain, regions, today);
  const lastPain = days.at(-1);
  const afterPain = lastPain ? ymd(addDays(fromYmd(lastPain), 1)) : null;
  const countFrom = afterPain && afterPain > plan.loadSince ? afterPain : plan.loadSince;
  const since = differenceInCalendarDays(fromYmd(today), fromYmd(countFrom));
  const weeksDone = Math.max(0, Math.min(plan.weeksPerStep, Math.floor(since / 7)));
  const cleanSessions = sessions.filter(
    s => s.date >= countFrom && cleanSession(s, plan.loadKg)
  ).length;
  const base = { weeksDone, cleanSessions, countFrom };
  if (plan.loadKg >= plan.targetKg) return { kind: "done", ...base };
  const latest = latestPain(pain, regions, today);
  const recent =
    lastPain != null &&
    differenceInCalendarDays(fromYmd(today), fromYmd(lastPain)) < plan.weeksPerStep * 7;
  if (latest && recent) {
    const spot = cap(painLabel(latest));
    const reason = latest.ongoing
      ? `${spot} pain is ongoing`
      : `${spot} pain logged on ${format(fromYmd(lastPain!), "d MMM")}`;
    return { kind: "held", ...base, reason };
  }
  const due = since >= plan.weeksPerStep * 7 && cleanSessions >= CLEAN_SESSIONS;
  return { kind: due ? "due" : "waiting", ...base };
};

/** The plan after "Use 9 kg": one step on, never past the target, the clock restarted */
export const stepUp = (plan: LoadPlan, today: string): LoadPlan => ({
  ...plan,
  loadKg: Math.min(Math.round((plan.loadKg + plan.stepKg) * 100) / 100, plan.targetKg),
  loadSince: today,
});

/** Roughly when the target is reached at full pace: "around April 2027" */
export const targetDate = (
  plan: Pick<LoadPlan, "loadKg" | "targetKg" | "stepKg" | "weeksPerStep">,
  today: string
) => {
  const steps = Math.max(0, Math.ceil((plan.targetKg - plan.loadKg) / plan.stepKg));
  return `around ${format(addDays(fromYmd(today), steps * plan.weeksPerStep * 7), "MMMM yyyy")}`;
};

/** Which offer an exercise without a plan gets after a weighted set; null for none (spec: Offers) */
export const offerFor = ({
  tendonHeavy,
  regions,
  pain,
  hasPlan,
  dismissed,
  today,
}: {
  tendonHeavy: boolean;
  regions: string[];
  pain: PainRow[];
  hasPlan: boolean;
  /** This exercise's offer_dismissed events */
  dismissed: { offer: "flag" | "pain"; date: string }[];
  today: string;
}): PlanOffer | null => {
  if (hasPlan) return null;
  const days = painDays(pain, regions, today);
  const last = days.at(-1);
  if (last) {
    const age = differenceInCalendarDays(fromYmd(today), fromYmd(last));
    const lastDismissal = dismissed
      .filter(d => d.offer === "pain")
      .map(d => d.date)
      .sort()
      .at(-1);
    if (age >= PAIN_QUIET_DAYS && age <= OLD_PAIN_DAYS && !(lastDismissal && lastDismissal >= last))
      return { kind: "pain", spot: painLabel(latestPain(pain, regions, today)!) };
  }
  if (tendonHeavy && !dismissed.some(d => d.offer === "flag")) return { kind: "flag" };
  return null;
};

// ---------- the workout card's banner and the setup sheet ----------

/** What the plan banner on a workout card shows (spec: What the user sees, 1 and 3) */
export type PlanBanner =
  | { kind: "offer"; offer: PlanOffer; work: string }
  | { kind: "due"; loadKg: number; nextKg: number; weeksDone: number; cleanSessions: number }
  | { kind: "held"; loadKg: number; reason: string; cleanSessions: number }
  | { kind: "reached"; targetKg: number };

/** "8", "8.5", "1.25": kg without float noise */
export const kgText = (kg: number) => String(Math.round(kg * 100) / 100);
/**
 * A plan's kg in words: "12.5 kg" for an external load, "+12.5 kg" for weight added on a
 * bodyweight exercise (a belt or vest), as the set lines and the plan sheet write it
 */
export const planKgText = (kg: number, loadStyle = "external") =>
  `${loadStyle === "bodyweight" ? "+" : ""}${kgText(kg)} kg`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A plan's banner for its status: due and held show one, waiting and done none */
export const planBanner = (
  plan: LoadPlan,
  status: PlanStatus,
  today: string
): PlanBanner | null => {
  if (status.kind === "due")
    return {
      kind: "due",
      loadKg: plan.loadKg,
      nextKg: stepUp(plan, today).loadKg,
      weeksDone: status.weeksDone,
      cleanSessions: status.cleanSessions,
    };
  if (status.kind === "held")
    return {
      kind: "held",
      loadKg: plan.loadKg,
      reason: status.reason ?? "",
      cleanSessions: status.cleanSessions,
    };
  return null;
};

/** The banner's words: title, grey line and the two buttons (none on held and reached) */
export const planBannerText = (
  b: PlanBanner,
  /** The exercise's: added weight on bodyweight reads "+9 kg" */
  loadStyle = "external"
): { title: string; line?: string; use?: string; later?: string } => {
  const kg = (n: number) => planKgText(n, loadStyle);
  switch (b.kind) {
    case "offer":
      return b.offer.kind === "pain"
        ? {
            title: `Your ${b.offer.spot} pain has cleared. Climb back slowly on this?`,
            use: "Set up plan",
            later: "Not now",
          }
        : {
            title: "Plan slow steps for this?",
            line: `${b.work} work loads tendons. They adapt slower than muscle, so add load about once a month.`,
            use: "Set up plan",
            later: "Not now",
          };
    case "due":
      return {
        title: `Step up to ${kg(b.nextKg)}?`,
        line: `${kg(b.loadKg)} has been clean for ${plural(b.weeksDone, "week")}, ${plural(b.cleanSessions, "session")}.`,
        use: `Use ${kg(b.nextKg)}`,
        later: "Not yet",
      };
    case "held":
      return {
        title: `Staying at ${kg(b.loadKg)}`,
        line: `${b.reason}. Next step once ${kg(b.loadKg)} is clean again: ${Math.min(b.cleanSessions, CLEAN_SESSIONS)} of ${CLEAN_SESSIONS} sessions so far.`,
      };
    case "reached":
      return { title: `Target reached: ${kg(b.targetKg)}` };
  }
};

/** The heaviest kg of the logged work sets (no warm-ups, no skipped); 0 when none carries kg */
export const heaviestWorkKg = (
  sets: { warmup: boolean; skipped: boolean; segments: { loadKg: number | null }[] }[]
) =>
  Math.max(
    0,
    ...sets.filter(s => !s.warmup && !s.skipped).flatMap(s => s.segments.map(g => g.loadKg ?? 0))
  );

/**
 * Whether a card shows its plan offer: once a work set with kg is logged, or before that when the
 * card holds the workout's next set and its planned rows carry kg, so the offer comes as the
 * exercise starts instead of after set 1
 */
export const offerShows = (
  sets: Parameters<typeof heaviestWorkKg>[0],
  planned: ({ segments: { loadKg: number | null }[] } | null)[],
  isNext: boolean
) =>
  heaviestWorkKg(sets) > 0 ||
  (isNext &&
    !sets.some(s => !s.warmup) &&
    planned.some(r => r?.segments.some(g => (g.loadKg ?? 0) > 0)));

/** The kg a new plan starts from: the heaviest work set logged, or the planned rows' before set 1 */
export const offerStartKg = (
  sets: Parameters<typeof heaviestWorkKg>[0],
  planned: ({ segments: { loadKg: number | null }[] } | null)[]
) =>
  heaviestWorkKg(sets) ||
  Math.max(0, ...planned.flatMap(r => r?.segments.map(g => g.loadKg ?? 0) ?? []));

/** The setup sheet's four values */
export type PlanForm = Pick<LoadPlan, "loadKg" | "targetKg" | "stepKg" | "weeksPerStep">;
export const MIN_STEP_KG = 0.5;
export const MAX_WEEKS = 12;
const round2 = (n: number) => Math.round(n * 100) / 100;

const PLATE_KG = 1.25;
/** Of all that's lifted: what a step adds on a pull-up or dip, or on a light tendon-heavy lift */
const STEP_SHARE = 0.025;

/**
 * A light tendon-heavy lift: a wrist or finger lift, or straight-arm work on a cable. A fixed 1 kg
 * is about 7% of a 15 kg wrist curl, so it steps by a share of its load (research note
 * 2026-12-23-tendon-load-pacing).
 */
export const isLightTendonLift = (e: {
  loadStyle: string;
  pattern: string;
  equipment: string | null;
}) => e.loadStyle === "external" && (e.pattern === "wrist_forearm" || e.equipment === "cable");

/**
 * A new plan's prefill: the load, two steps up as the target. A tendon-heavy exercise climbs
 * 4 weeks a step by the exercise's step (1 kg on a straight-arm raise is a lot); a light one
 * (`light`) by about 2.5% of its load, at least 0.5 kg. Any other climbs 2 weeks a step, and
 * weight added on bodyweight (`bodyweightKg` given) steps by about 2.5% of all that's lifted, in
 * 1.25 kg plates: 1 kg on a 78 kg pull-up is barely 1%.
 */
export const planDefaults = (
  loadKg: number,
  stepKg: number,
  {
    tendon = true,
    light = false,
    bodyweightKg = null,
  }: { tendon?: boolean; light?: boolean; bodyweightKg?: number | null } = {}
): PlanForm => {
  if (tendon && light) {
    const share = Math.round((loadKg * STEP_SHARE) / MIN_STEP_KG) * MIN_STEP_KG;
    stepKg = Math.max(MIN_STEP_KG, share);
  }
  const bodyStep =
    !tendon && bodyweightKg != null
      ? Math.round(((bodyweightKg + loadKg) * STEP_SHARE) / PLATE_KG) * PLATE_KG
      : 0;
  const step = round2(Math.max(stepKg, bodyStep));
  return {
    loadKg: round2(loadKg),
    targetKg: round2(loadKg + 2 * step),
    stepKg: step,
    weeksPerStep: tendon ? 4 : 2,
  };
};

/** One −/+ press on a sheet row; the target always stays at least a step above the load */
export const nudgePlan = (f: PlanForm, field: keyof PlanForm, dir: 1 | -1): PlanForm => {
  const next = { ...f };
  if (field === "loadKg") next.loadKg = Math.max(0, round2(f.loadKg + dir * f.stepKg));
  if (field === "targetKg") next.targetKg = round2(f.targetKg + dir * f.stepKg);
  if (field === "stepKg") next.stepKg = Math.max(MIN_STEP_KG, round2(f.stepKg + dir * MIN_STEP_KG));
  if (field === "weeksPerStep")
    next.weeksPerStep = Math.min(MAX_WEEKS, Math.max(1, f.weeksPerStep + dir));
  next.targetKg = Math.max(next.targetKg, round2(next.loadKg + next.stepKg));
  return next;
};

/** "elbow", "lower back": a region as the rule line names it */
export const regionLabel = (region: string) =>
  (
    (AREA_LABEL as Record<string, string>)[region] ??
    (MUSCLE_LABEL as Record<string, string>)[region] ??
    region.replace(/_/g, " ")
  ).toLowerCase();

const joinOr = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} or ${items.at(-1)}`;

/** One rule tile on the setup sheet: its icon, the short rule and why (a tap) */
export type PlanRule = {
  icon: "calendar" | "check-circle" | "pain" | "flame";
  text: string;
  why: string;
};

/** The setup sheet's "A step counts when" tiles: the weeks, the clean sessions, the pain, stop short */
export const planRules = (form: PlanForm, regions: string[]): PlanRule[] => {
  const where = joinOr(regions.map(regionLabel));
  return [
    {
      icon: "calendar",
      text: `${plural(form.weeksPerStep, "week")} at a load`,
      why:
        `Each load stays at least ${plural(form.weeksPerStep, "week")}: tendons adapt slower than ` +
        "muscles, so they get time to catch up before the next step.",
    },
    {
      icon: "check-circle",
      text: `${CLEAN_SESSIONS} clean sessions`,
      why:
        `${CLEAN_SESSIONS} sessions at the load must be clean: all reps done, and no pain, bad form ` +
        "or failed tag on its sets.",
    },
    ...(regions.length
      ? [
          {
            icon: "pain" as const,
            text: `No ${where} pain`,
            why: `Pain logged in the ${where} holds the count until a session is clean again.`,
          },
        ]
      : []),
    { icon: "flame", text: STOP_SHORT, why: STOP_SHORT_WHY },
  ];
};

/** The climb the setup sheet draws: each step's day and kg, from today's load to the target */
export const planClimb = (form: PlanForm, today: string) => {
  const steps = Math.max(0, Math.ceil((form.targetKg - form.loadKg) / form.stepKg - 1e-9));
  return Array.from({ length: steps + 1 }, (_, i) => ({
    date: ymd(addDays(fromYmd(today), i * form.weeksPerStep * 7)),
    kg: Math.min(round2(form.loadKg + i * form.stepKg), form.targetKg),
  }));
};

/** Why a new plan's step is what planDefaults made it, for the sheet's suggestion line */
export const stepWhy = (
  loadKg: number,
  stepKg: number,
  opts: { tendon?: boolean; light?: boolean; bodyweightKg?: number | null } = {}
) => {
  const { tendon = true, light = false, bodyweightKg = null } = opts;
  if (tendon && light) return "Small jumps: about 2.5% of the weight";
  if (!tendon && bodyweightKg != null && planDefaults(loadKg, stepKg, opts).stepKg > stepKg)
    return "Small jumps: about 2.5% of you plus the kg";
  return "The smallest jump set for this exercise";
};

// ---------- the progress page's Tendon plan block ----------

/** How far the current step is: the weeks part and the sessions part, the smaller of the two (0–1) */
export const planProgress = (plan: Pick<LoadPlan, "weeksPerStep">, status: PlanStatus) =>
  Math.max(
    0,
    Math.min(
      1,
      status.weeksDone / plan.weeksPerStep,
      Math.min(status.cleanSessions, CLEAN_SESSIONS) / CLEAN_SESSIONS
    )
  );

/**
 * The block's words: "8 kg → 10 kg" ("+10 kg → +25 kg" for added weight, `loadStyle`), "step
 * every 4 wk" and the next-step line (held: the reason)
 */
export const planBlockText = (
  plan: LoadPlan,
  status: PlanStatus,
  today: string,
  loadStyle = "external"
) => ({
  range: `${planKgText(plan.loadKg, loadStyle)} → ${planKgText(plan.targetKg, loadStyle)}`,
  pace: `step every ${plan.weeksPerStep} wk`,
  next:
    status.kind === "held"
      ? (status.reason ?? "")
      : status.kind === "done"
        ? `Target reached: ${planKgText(plan.targetKg, loadStyle)}`
        : `Next step ${planKgText(stepUp(plan, today).loadKg, loadStyle)}: week ${status.weeksDone} of ${plan.weeksPerStep} · ` +
          `${Math.min(status.cleanSessions, CLEAN_SESSIONS)} of ${CLEAN_SESSIONS} clean sessions`,
});

/** The finish page's "Next time" line for a plan's exercise: its look, the change and why */
export type PlanNextTime = {
  tone: "waiting" | "due" | "held" | "done";
  change: string;
  reason: string;
};

/**
 * A plan's "Next time" line after a workout (`workoutId`), its status counting that workout. The
 * workout is named clean or not only when it counts (on or after countFrom, not on the day the load
 * changed, as a step taken in it leaves its sets at the old kg). A reached plan says so: normal
 * progression comes back. Added weight on a bodyweight exercise (`loadStyle`) reads "+25 kg".
 */
export const planNextTime = (
  plan: LoadPlan,
  status: PlanStatus,
  sessions: PlanSession[],
  workoutId: string,
  today: string,
  loadStyle = "external"
): PlanNextTime => {
  const load = planKgText(plan.loadKg, loadStyle);
  if (status.kind === "done" || plan.loadKg >= plan.targetKg)
    return {
      tone: "done",
      change: "target reached",
      reason: `Plan done at ${load} · normal progression from next time`,
    };
  const next = planKgText(stepUp(plan, today).loadKg, loadStyle);
  if (status.kind === "due")
    return {
      tone: "due",
      change: `ready for ${next}`,
      reason: `Plan · ${load} clean for ${plan.weeksPerStep} weeks. Step up on its card next workout`,
    };
  if (status.kind === "held")
    return {
      tone: "held",
      change: `stays at ${load}`,
      reason: `Plan · ${status.reason}. Counting starts again once it's clean`,
    };
  const session = sessions.find(x => x.workoutId === workoutId);
  const counts = session && session.date >= status.countFrom && session.date !== plan.loadSince;
  const workoutText = counts
    ? cleanSession(session, plan.loadKg)
      ? " · this workout was clean"
      : " · this workout didn't count"
    : "";
  return {
    tone: "waiting",
    change: `stays at ${load}`,
    reason:
      `Plan${workoutText} · step to ${next}: week ${status.weeksDone} of ${plan.weeksPerStep}, ` +
      `${Math.min(status.cleanSessions, CLEAN_SESSIONS)} of ${CLEAN_SESSIONS} clean sessions`,
  };
};

/** One plan history event as stored (load_plan_event) */
export type PlanEventRow = { id: string; date: string; kind: string; loadKg: number | null };

/** A history event's words; null for dismissed offers and unknown kinds, which aren't shown */
export const planEventText = (
  e: Pick<PlanEventRow, "kind" | "loadKg">,
  loadStyle = "external"
): string | null => {
  const kg = planKgText(e.loadKg ?? 0, loadStyle);
  switch (e.kind) {
    case "started":
      return `Started at ${kg}`;
    case "restarted":
      return `Restarted at ${kg}`;
    case "stepped":
      return `Stepped to ${kg}`;
    case "reached":
      return `Reached ${kg}`;
    case "stopped":
      return "Stopped";
    default:
      return null;
  }
};

/** The history lines in the order given, dismissed offers left out: "20 Dec 2026" + text */
export const planHistory = (events: PlanEventRow[], loadStyle = "external") =>
  events.flatMap(e => {
    const text = planEventText(e, loadStyle);
    return text == null ? [] : [{ id: e.id, date: format(fromYmd(e.date), "d MMM yyyy"), text }];
  });

/** An exercise a plan can be set up on: an external load, or any set in its history with kg */
export const canPlanLoad = (loadStyle: string, sets: { segments: { loadKg: number | null }[] }[]) =>
  loadStyle === "external" || sets.some(s => s.segments.some(g => (g.loadKg ?? 0) > 0));

/** The heaviest kg of the last workout in a list of work sets (oldest first); 0 when none */
export const lastWorkoutKg = (
  sets: { workoutId: string; segments: { loadKg: number | null }[] }[]
) => {
  const last = sets.at(-1)?.workoutId;
  return Math.max(
    0,
    ...sets.filter(s => s.workoutId === last).flatMap(s => s.segments.map(g => g.loadKg ?? 0))
  );
};

/** Each workout's heaviest kg in the last `days` days (oldest first), for the setup sheet's graph */
export const workoutKgs = (
  sets: { workoutId: string; startedAt: string; segments: { loadKg: number | null }[] }[],
  today: string,
  days = 120
) => {
  const from = ymd(addDays(fromYmd(today), -days));
  const out: { date: string; kg: number }[] = [];
  let last: string | null = null;
  for (const s of sets) {
    const date = ymd(new Date(s.startedAt));
    if (date < from) continue;
    const kg = Math.max(0, ...s.segments.map(g => g.loadKg ?? 0));
    if (s.workoutId === last) out[out.length - 1].kg = Math.max(out[out.length - 1].kg, kg);
    else out.push({ date, kg });
    last = s.workoutId;
  }
  return out;
};
