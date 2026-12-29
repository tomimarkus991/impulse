import { addDays, differenceInCalendarDays, format } from "date-fns";
import type { IconName } from "../components/ui/Icon";
import type { SelectBodyLog, SelectPain } from "../db/types";
import { fromYmd, ymd } from "./guardrails/history";
import { painRows, type PainEntry } from "./pain";
import { isGroupOn, MASSAGE_TYPE_LABEL, type MassageType } from "./massage";
import { painSpotLabel } from "./setTags";

export const CAUSES = ["joint_crack", "lifting", "chores", "slept", "sport", "unknown"] as const;
export type Cause = (typeof CAUSES)[number];
export const CAUSE_LABEL: Record<Cause, string> = {
  joint_crack: "Cracked a joint",
  lifting: "Lifting",
  chores: "Chores",
  slept: "Slept wrong",
  sport: "Sport",
  unknown: "Don't know",
};

export const LASTED = ["minutes", "hours", "day", "days"] as const;
export type Lasted = (typeof LASTED)[number];
export const LASTED_LABEL: Record<Lasted, string> = {
  minutes: "Minutes",
  hours: "Hours",
  day: "A day",
  days: "Days",
};

export type BodyLogKind = "pain" | "off" | "massage" | "unwell";
export type BodyLogStatus = "ongoing" | "gone";

/** How unwell: an Unwell log's only detail besides since when and whether it is still there */
export const SEVERITIES = ["a_bit_off", "coming_down", "sick"] as const;
export type Severity = (typeof SEVERITIES)[number];
export const SEVERITY_LABEL: Record<Severity, string> = {
  a_bit_off: "A bit off",
  coming_down: "Coming down with something",
  sick: "Sick",
};

/** "Since" as chips; Earlier picks a date */
export const SINCE = ["today", "yesterday", "two_days", "earlier"] as const;
export type Since = (typeof SINCE)[number];
export const SINCE_LABEL: Record<Since, string> = {
  today: "Today",
  yesterday: "Yesterday",
  two_days: "2 days ago",
  earlier: "Earlier…",
};
const SINCE_DAYS: Record<Exclude<Since, "earlier">, number> = {
  today: 0,
  yesterday: 1,
  two_days: 2,
};

/** The day a Since chip means, counted back from `day` (ymd); Earlier keeps the picked `date` */
export const sinceDate = (since: Since, day: string, date: string) =>
  since === "earlier" ? date : ymd(addDays(fromYmd(day), -SINCE_DAYS[since]));

/** The chip a start day shows as, counted back from `day` (ymd): Earlier for before 2 days */
export const sinceOf = (date: string, day: string): Since => {
  const days = differenceInCalendarDays(fromYmd(day), fromYmd(date));
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days === 2 ? "two_days" : "earlier";
};

/**
 * The Since chips' labels for logging on `day`: Today / Yesterday / 2 days ago on today, the
 * dates themselves on any other day, past or future ("Tue 8 Dec" / "Mon 7" / "Sun 6")
 */
export const sinceLabels = (day: string, now: Date): Record<Since, string> => {
  if (day === ymd(now)) return SINCE_LABEL;
  const back = (n: number, pattern: string) => format(addDays(fromYmd(day), -n), pattern);
  return {
    today: back(0, "EEE d MMM"),
    yesterday: back(1, "EEE d"),
    two_days: back(2, "EEE d"),
    earlier: SINCE_LABEL.earlier,
  };
};

/** What the log sheet edits; spots of a feels-off log or a massage have score 0 */
export type BodyLogDraft = {
  date: string;
  kind: BodyLogKind;
  spots: PainEntry[];
  cause: Cause | null;
  note: string;
  status: BodyLogStatus;
  lasted: Lasted | null;
  /** A massage's; dropped for pain and feels off */
  massageType?: MassageType | null;
  /**
   * The day a gone log went (yyyy-MM-dd), when it was picked: Unwell's Ended, or pain and feels
   * off that lasted days. Dropped for a massage and for pain that lasted less than days.
   */
  goneOn?: string | null;
  /** A massage's 1–5; dropped for pain and feels off */
  intensity?: number | null;
  /** An Unwell log's; dropped for every other kind */
  severity?: Severity | null;
};

/**
 * The log row and its spots' pain rows; `id` keeps an edited log's id. A massage is done when
 * logged: it has no cause and is saved gone, so it never asks whether it is still there. Unwell
 * has no spots and no cause, only how bad.
 */
export const bodyLogRows = (
  d: BodyLogDraft,
  newId: () => string,
  id: string = newId()
): { log: SelectBodyLog; pain: SelectPain[] } => {
  const massage = d.kind === "massage";
  const unwell = d.kind === "unwell";
  const status = massage ? "gone" : d.status;
  return {
    log: {
      id,
      date: d.date,
      kind: d.kind,
      cause: massage || unwell ? null : d.cause,
      note: d.note.trim() || null,
      status,
      lasted: status === "gone" && !massage ? d.lasted : null,
      goneOn:
        status === "gone" && (unwell || (!massage && d.lasted === "days"))
          ? (d.goneOn ?? null)
          : null,
      massageType: massage ? (d.massageType ?? null) : null,
      intensity: massage ? (d.intensity ?? null) : null,
      severity: unwell ? (d.severity ?? null) : null,
    },
    pain:
      d.kind === "unwell"
        ? []
        : painRows(d.spots, { date: d.date, logId: id, reason: d.kind }, newId),
  };
};

export const BODY_LOG_KIND_LABEL: Record<BodyLogKind, string> = {
  pain: "Pain",
  off: "Feels off",
  massage: "Massage",
  unwell: "Unwell",
};

/** "Today", "Yesterday", else "Tue 8 Dec" */
export const dayLabel = (date: string, now: Date) => {
  const days = differenceInCalendarDays(now, fromYmd(date));
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : format(fromYmd(date), "EEE d MMM");
};

/** The body log sheet's title: what and when, "Unwell · Tue 8 Dec" or "Pain · Today" */
export const bodyLogTitle = (kind: BodyLogKind, date: string, now: Date) =>
  `${BODY_LOG_KIND_LABEL[kind]} · ${dayLabel(date, now)}`;

export const goneUpdate = (lasted: Lasted | null, now: Date) => ({
  status: "gone" as const,
  lasted,
  goneOn: ymd(now),
});

/**
 * "Lasted 10 days" once a log that took a day or more knows the day it went (`goneOn`), else its
 * label, "Lasted hours"; null when it has no duration
 */
export const lastedLine = (lasted: string | null, date: string, goneOn: string | null) => {
  const label = LASTED_LABEL[lasted as Lasted];
  if (!label) return null;
  const days = goneOn ? differenceInCalendarDays(fromYmd(goneOn), fromYmd(date)) : 0;
  if ((lasted === "day" || lasted === "days") && days >= 1)
    return days === 1 ? "Lasted a day" : `Lasted ${days} days`;
  return `Lasted ${label.toLowerCase()}`;
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type LogLines = { icon: IconName; title: string; sub: string };

/** A massage names up to this many areas; more read as a count beside the figure that shows them */
const MASSAGE_NAMED_AREAS = 2;

/** "Massage · Traps, Lower back" (or "Massage · 7 areas") over "Deep tissue · intensity 4" */
const massageLines = (log: SelectBodyLog, spots: PainEntry[]): LogLines => {
  // Both sides of a muscle are one area
  const parts = [...new Map(spots.map(s => [s.part, { ...s, side: null }])).values()];
  const areas = isGroupOn(spots, "full_body")
    ? "Full body"
    : parts.length > MASSAGE_NAMED_AREAS
      ? `${parts.length} areas`
      : parts.map(s => cap(painSpotLabel(s))).join(", ");
  const type = MASSAGE_TYPE_LABEL[log.massageType as MassageType];
  const sub = [type ?? "Massage", log.intensity != null ? `intensity ${log.intensity}` : null]
    .filter(Boolean)
    .join(" · ");
  return { icon: "massage", title: `Massage · ${areas}`, sub };
};

/**
 * A list row: the kind's icon and "Neck 5 · Cracked a joint" (or "Unwell · Sick") over "Since
 * yesterday" / "Lasted hours · gone"
 */
export const logLines = (log: SelectBodyLog, spots: PainEntry[], now: Date): LogLines => {
  if (log.kind === "massage") return massageLines(log, spots);
  const off = log.kind === "off";
  const unwell = log.kind === "unwell";
  const names = unwell
    ? ["Unwell", SEVERITY_LABEL[log.severity as Severity]].filter(Boolean).join(" · ")
    : spots.map(s => cap(painSpotLabel(s)) + (off ? "" : ` ${s.score}`)).join(", ");
  const cause = log.cause ? ` · ${CAUSE_LABEL[log.cause as Cause] ?? log.cause}` : "";
  const days = differenceInCalendarDays(now, fromYmd(log.date));
  const since = days <= 0 ? "today" : days === 1 ? "yesterday" : format(fromYmd(log.date), "d MMM");
  const lasted = lastedLine(log.lasted, log.date, log.goneOn);
  const sub = log.status !== "gone" ? `Since ${since}` : lasted ? `${lasted} · gone` : "Gone";
  return { icon: unwell ? "unwell" : off ? "off" : "pain", title: `${names}${cause}`, sub };
};
