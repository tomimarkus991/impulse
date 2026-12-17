import { differenceInCalendarDays, format, subDays } from "date-fns";
import { AREA_LABEL, MUSCLE_LABEL } from "../labels";
import { painSpotLabel, type PainSpot } from "../setTags";
import { CAUSE_LABEL, type Cause } from "../bodyLog";
import { fromYmd, painSessions, ymd, type PainSession } from "./history";
import { regionOf, regionSpot } from "./regions";
import type { Fix, FixSpot, GuardrailInput, PainRow, Warning } from "./types";

export const HIGH = 6;
/** How far back pain felt still asks to take it slow on what loads the spot */
export const OLD_PAIN_DAYS = 120;
/** Pain this low ("Mild, you train as normal") is only watched until it comes back */
export const SMALL_PAIN = 4;
/** A small pain back at the spot within this many days counts as coming back */
export const REPEAT_DAYS = 30;
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "left elbow"; an unknown part (an old or renamed one) shows as stored instead of throwing */
export const spotLabel = (spot: PainSpot) => {
  // hasOwn, not `in`: a part named "toString" would find Object's method
  const known = Object.hasOwn(spot.kind === "muscle" ? MUSCLE_LABEL : AREA_LABEL, spot.part);
  return known ? painSpotLabel(spot) : spot.side ? `${spot.side} ${spot.part}` : spot.part;
};

const isPain = (r: PainRow) => r.reason == null || r.reason === "pain";
const day = (date: string) => format(fromYmd(date), "d MMM");
const causeText = (cause: string | null | undefined) =>
  cause ? ` · ${CAUSE_LABEL[cause as Cause]?.toLowerCase() ?? cause}` : "";

/**
 * One warning per region (regionOf: any side, a muscle with its joint), the worst that fires:
 * - red: the last 3 pain sessions each higher than the one before, the latest within 14 days; or
 *   a score of 6 or more in the last 7 days, a body log still there counting as today (spec 2.1)
 * - amber: a pain body log still there, at any score, however old
 * - amber, start card only: pain felt in the last 120 days, a gone log's too. A small pain (1–4)
 *   is only watched: it asks once one scored over 4, or a pain came back within 30 days
 *
 * Each skips the exercises while the pain is still there or rising, else eases them back in
 * (spec 2.5): an easier version first, back to full over 3 workouts.
 */
export const painWarnings = (input: GuardrailInput, { carryOngoing = true } = {}): Warning[] => {
  const today = ymd(input.now);
  const felt = input.pain.filter(isPain);
  // A gone log's rows stay in the input for the other rules and the old-pain card, but never
  // warn red or sore
  const live = felt.filter(r => !r.gone);
  const sessionsBy = painSessions(live);
  const regions = [...new Set(felt.map(regionOf))];
  return regions.flatMap((region): Warning[] => {
    const mine = (rows: PainRow[]) => rows.filter(r => regionOf(r) === region);
    const history = lastPains(mine(felt), today);
    const red = redWarning(input, region, sessionsBy.get(region) ?? [], mine(live), carryOngoing);
    if (red) return [{ ...red, history }];
    const ongoing = carryOngoing
      ? mine(live).filter(r => r.ongoing && r.score > 0 && r.date <= today)
      : [];
    if (ongoing.length) return [{ ...soreWarning(region, ongoing), history }];
    const old = mine(felt).filter(
      r => r.score > 0 && r.date <= today && r.date >= ymd(subDays(input.now, OLD_PAIN_DAYS))
    );
    return worthAsking(old) ? [{ ...oldWarning(region, old), history }] : [];
  });
};

/** A start card's pain strip: the last 3 days the spot hurt up to today, oldest first */
export const lastPains = (rows: PainRow[], today: string): NonNullable<Warning["history"]> => {
  const days = new Map<string, { date: string; score: number; exerciseId: string | null }>();
  for (const r of rows) {
    if (r.score <= 0 || r.date > today) continue;
    const d = days.get(r.date);
    if (!d || r.score > d.score)
      days.set(r.date, {
        date: r.date,
        score: r.score,
        exerciseId: r.exerciseId ?? d?.exerciseId ?? null,
      });
    else if (!d.exerciseId && r.exerciseId) d.exerciseId = r.exerciseId;
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-3);
};

const byDate = (a: PainRow, b: PainRow) => a.date.localeCompare(b.date);

/** Old pain asks again once it was over small, or two pain days were within REPEAT_DAYS */
const worthAsking = (old: PainRow[]) => {
  if (old.some(r => r.score > SMALL_PAIN)) return true;
  const days = [...new Set(old.map(r => r.date))].sort();
  return days.some(
    (d, i) => i > 0 && differenceInCalendarDays(fromYmd(d), fromYmd(days[i - 1])) <= REPEAT_DAYS
  );
};

/** The pain fix for the exercises it hurt on; null when none is known (a start card adds them) */
const painFixOf = (kind: "skip" | "easeSpot", exerciseIds: string[], spot: FixSpot): Fix | null =>
  !exerciseIds.length
    ? null
    : kind === "skip"
      ? { kind, exerciseIds, spot }
      : { kind, exerciseIds, spot, step: 1 };

/** The exercises the rows hurt on, each once */
const hurtOn = (rows: PainRow[]) => [...new Set(rows.flatMap(r => r.exerciseId ?? []))];

/** "Right traps sore since 4 Nov · take it slow": a pain log still there under 6 */
const soreWarning = (region: string, ongoing: PainRow[]): Warning => {
  const rows = [...ongoing].sort(byDate);
  const first = rows[0];
  const spot = regionSpot(rows);
  const label = cap(spotLabel(spot as PainSpot));
  const level = Math.max(...rows.map(r => r.score));
  return {
    rule: "pain",
    key: `pain:${region}`,
    severity: "amber",
    subject: label,
    title: `${label} sore since ${day(first.date)} · take it slow`,
    reason: `Logged at ${level}${causeText(first.cause)}`,
    level,
    fix: null,
    spot,
    painFix: "skip",
    source: { exerciseIds: [], log: { cause: first.cause ?? null, since: first.date } },
  };
};

/** "You had right traps pain on 2 Oct · ease back in": the latest pain of the last 120 days */
const oldWarning = (region: string, old: PainRow[]): Warning => {
  const rows = [...old].sort(byDate);
  const last = rows[rows.length - 1];
  const spot = regionSpot(rows) as FixSpot;
  const exerciseIds = hurtOn(rows);
  return {
    rule: "pain",
    key: `pain:${region}`,
    severity: "amber",
    subject: cap(spotLabel(spot as PainSpot)),
    title: `You had ${spotLabel(spot as PainSpot)} pain on ${day(last.date)} · ease back in`,
    reason: `Scored ${last.score}`,
    level: last.score,
    fix: painFixOf("easeSpot", exerciseIds, spot),
    spot,
    startOnly: true,
    painFix: "easeSpot",
    source: { exerciseIds, log: null },
  };
};

/** The red warning (spec 2.1), or null when the region's pain is neither high nor rising */
const redWarning = (
  { now }: GuardrailInput,
  region: string,
  sessions: PainSession[],
  rows: PainRow[],
  carryOngoing: boolean
): Warning | null => {
  if (!sessions.length) return null;
  const today = ymd(now);
  const since = (days: number) => ymd(subDays(now, days));
  const spot = regionSpot([...rows].sort(byDate));
  const last3 = sessions.slice(-3);
  const rising =
    last3.length === 3 &&
    last3[0].score < last3[1].score &&
    last3[1].score < last3[2].score &&
    last3[2].date >= since(14);
  const recent = sessions.filter(s => s.date >= since(7) && s.date <= today);
  const high = recent.reduce((m, s) => Math.max(m, s.score), 0);
  // A log still there counts as today's pain until it is marked gone (spec §2); only the high
  // check carries it, so rising still compares real sessions. A log dated ahead isn't yet
  const ongoing = carryOngoing ? rows.filter(r => r.ongoing && r.date <= today) : [];
  const carried = ongoing.reduce((m, r) => Math.max(m, r.score), 0);
  const peak = Math.max(high, carried);
  if (!rising && peak < HIGH) return null;
  const label = cap(spotLabel(spot as PainSpot));
  const exerciseIds = [
    ...new Set(sessions.filter(s => s.date >= since(28)).flatMap(s => s.exerciseIds)),
  ];
  const level = Math.max(sessions.at(-1)!.score, peak);
  const top = recent.find(s => s.score === high);
  // Still there or rising: skip; a high score from days ago with nothing still there eases back in
  const painFix = rising || ongoing.some(r => r.score > 0) ? "skip" : "easeSpot";
  // The log that set `carried`: the earliest one at that score
  const setter = ongoing
    .filter(r => r.score === carried)
    .reduce<PainRow | undefined>((a, r) => (!a || r.date < a.date ? r : a), undefined);
  const fromLog = carried >= high ? setter : undefined;
  // A function: `top` is undefined when only the rising branch fired with nothing in the last 7 days
  const highReason = () =>
    fromLog
      ? `Still there since ${day(fromLog.date)}${causeText(fromLog.cause)}`
      : `Scored ${high} on ${day(top!.date)}`;
  return {
    rule: "pain",
    key: `pain:${region}`,
    severity: "red",
    subject: label,
    title: rising ? `${label} pain rising` : `${label} pain at ${peak}`,
    reason: rising
      ? `${last3.map(s => s.score).join(" → ")} over your last 3 ${last3.every(s => s.workoutId) ? "workouts" : "sessions"}`
      : highReason(),
    level,
    fix: painFixOf(painFix, exerciseIds, spot as FixSpot),
    spot,
    painFix,
    source:
      !rising && fromLog
        ? { exerciseIds: [], log: { cause: fromLog.cause ?? null, since: fromLog.date } }
        : { exerciseIds, log: null },
  };
};
