import { differenceInCalendarDays, format } from "date-fns";
import type { SelectBodyLog, SelectPain } from "../db/types";
import { fromYmd, ymd } from "./guardrails/history";
import { painRows, type PainEntry } from "./pain";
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

export type BodyLogKind = "pain" | "off";
export type BodyLogStatus = "ongoing" | "gone";

/** What the log sheet edits; spots of a feels-off log have score 0 */
export type BodyLogDraft = {
  date: string;
  kind: BodyLogKind;
  spots: PainEntry[];
  cause: Cause | null;
  note: string;
  status: BodyLogStatus;
  lasted: Lasted | null;
};

/** The log row and its spots' pain rows; `id` keeps an edited log's id */
export const bodyLogRows = (
  d: BodyLogDraft,
  newId: () => string,
  id: string = newId()
): { log: SelectBodyLog; pain: SelectPain[] } => ({
  log: {
    id,
    date: d.date,
    kind: d.kind,
    cause: d.cause,
    note: d.note.trim() || null,
    status: d.status,
    lasted: d.status === "gone" ? d.lasted : null,
    goneOn: null,
  },
  pain: painRows(d.spots, { date: d.date, logId: id, reason: d.kind }, newId),
});

/** Switching Pain ↔ Feels off keeps the spots; feels off has no score, pain starts again at 3 */
export const switchKind = (spots: PainEntry[], kind: BodyLogKind): PainEntry[] =>
  spots.map(s => ({ ...s, score: kind === "off" ? 0 : 3 }));

export const goneUpdate = (lasted: Lasted | null, now: Date) => ({
  status: "gone" as const,
  lasted,
  goneOn: ymd(now),
});

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A list row: "🤕 Neck 5 · Cracked a joint" over "Since yesterday" / "Lasted hours · gone" */
export const logLines = (log: SelectBodyLog, spots: PainEntry[], now: Date) => {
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
  return { title: `${off ? "〰️" : "🤕"} ${names}${cause}`, sub };
};
