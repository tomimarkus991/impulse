import { differenceInCalendarDays, format } from "date-fns";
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

export type BodyLogKind = "pain" | "off" | "massage";
export type BodyLogStatus = "ongoing" | "gone";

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
  /** A massage's 1–5; dropped for pain and feels off */
  intensity?: number | null;
};

/**
 * The log row and its spots' pain rows; `id` keeps an edited log's id. A massage is done when
 * logged: it has no cause and is saved gone, so it never asks whether it is still there.
 */
export const bodyLogRows = (
  d: BodyLogDraft,
  newId: () => string,
  id: string = newId()
): { log: SelectBodyLog; pain: SelectPain[] } => {
  const massage = d.kind === "massage";
  const status = massage ? "gone" : d.status;
  return {
    log: {
      id,
      date: d.date,
      kind: d.kind,
      cause: massage ? null : d.cause,
      note: d.note.trim() || null,
      status,
      lasted: status === "gone" && !massage ? d.lasted : null,
      goneOn: null,
      massageType: massage ? (d.massageType ?? null) : null,
      intensity: massage ? (d.intensity ?? null) : null,
    },
    pain: painRows(d.spots, { date: d.date, logId: id, reason: d.kind }, newId),
  };
};

/**
 * Switching kind keeps the spots; feels off and massage have no score, pain starts again at 3
 */
export const switchKind = (spots: PainEntry[], kind: BodyLogKind): PainEntry[] =>
  spots.map(s => ({ ...s, score: kind === "pain" ? 3 : 0 }));

export const goneUpdate = (lasted: Lasted | null, now: Date) => ({
  status: "gone" as const,
  lasted,
  goneOn: ymd(now),
});

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type LogLines = { icon: IconName; title: string; sub: string };

/** "Massage · Traps, Lower back" over "Deep tissue · intensity 4" */
const massageLines = (log: SelectBodyLog, spots: PainEntry[]): LogLines => {
  const areas = isGroupOn(spots, "full_body")
    ? "Full body"
    : spots.map(s => cap(painSpotLabel(s))).join(", ");
  const type = MASSAGE_TYPE_LABEL[log.massageType as MassageType];
  const sub = [type ?? "Massage", log.intensity != null ? `intensity ${log.intensity}` : null]
    .filter(Boolean)
    .join(" · ");
  return { icon: "massage", title: `Massage · ${areas}`, sub };
};

/**
 * A list row: the kind's icon and "Neck 5 · Cracked a joint" over "Since yesterday" /
 * "Lasted hours · gone"
 */
export const logLines = (log: SelectBodyLog, spots: PainEntry[], now: Date): LogLines => {
  if (log.kind === "massage") return massageLines(log, spots);
  const off = log.kind === "off";
  const names = spots.map(s => cap(painSpotLabel(s)) + (off ? "" : ` ${s.score}`)).join(", ");
  const cause = log.cause ? ` · ${CAUSE_LABEL[log.cause as Cause] ?? log.cause}` : "";
  const days = differenceInCalendarDays(now, fromYmd(log.date));
  const since = days <= 0 ? "today" : days === 1 ? "yesterday" : format(fromYmd(log.date), "d MMM");
  const sub =
    log.status === "gone"
      ? log.lasted
        ? `Lasted ${LASTED_LABEL[log.lasted as Lasted].toLowerCase()} · gone`
        : "Gone"
      : `Since ${since}`;
  return { icon: off ? "off" : "pain", title: `${names}${cause}`, sub };
};
