import { addDays, differenceInCalendarDays, format, set, startOfDay } from "date-fns";
import type { LoggedBody } from "../db/bodyLog";
import { CAUSE_LABEL, type Cause } from "../workout/bodyLog";
import { fromYmd } from "../workout/guardrails/history";
import { painSpotLabel } from "../workout/setTags";
import { DIGEST_WINDOW_DAYS, type DigestTime } from "./digest";

export type BodyLogReminder = { date: Date; title: string; body: string; logId: string };

/** Days after the log to ask on: 1, 3, 7, then every 7 days */
export const reminderOffsets = (upTo: number) => {
  const out = [1, 3, 7].filter(d => d <= upTo);
  for (let d = 14; d <= upTo; d += 7) out.push(d);
  return out;
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const text = (due: LoggedBody[], at: Date) => {
  const names = [...new Set(due.flatMap(l => l.spots.map(s => painSpotLabel(s))))];
  const allOff = due.every(l => l.log.kind === "off");
  if (due.length === 1 && names.length === 1) {
    const { log, spots } = due[0];
    const days = differenceInCalendarDays(at, fromYmd(log.date));
    const since = days === 1 ? "yesterday" : format(fromYmd(log.date), "d MMM");
    const score = log.kind === "off" ? "" : ` ${spots[0].score}`;
    const cause = log.cause
      ? ` · ${(CAUSE_LABEL[log.cause as Cause] ?? log.cause).toLowerCase()}`
      : "";
    return {
      title: allOff ? `Does your ${names[0]} still feel off?` : `Is your ${names[0]} still sore?`,
      body: `${cap(names[0])}${score} since ${since}${cause}`,
    };
  }
  const shown = names.slice(0, 2);
  const more = names.length > 2 ? ` +${names.length - 2}` : "";
  const list =
    names.length === 2 ? `${cap(shown[0])} and ${shown[1]}` : `${cap(shown.join(", "))}${more}`;
  return {
    title: `${list} still ${allOff ? "feel off" : "sore"}?`,
    body:
      due.length === 1
        ? `${cap(names.join(", "))} still logged as there`
        : `${due.length} things still logged as there`,
  };
};

/** One reminder per day any ongoing log is due, in the next 30 days, after `now` */
export const buildBodyLogReminders = (
  logs: LoggedBody[],
  now: Date,
  time: DigestTime
): BodyLogReminder[] => {
  const byDay = new Map<number, LoggedBody[]>();
  const end = addDays(startOfDay(now), DIGEST_WINDOW_DAYS);
  for (const l of logs) {
    if (l.log.status !== "ongoing" || !l.spots.length) continue;
    const start = fromYmd(l.log.date);
    for (const off of reminderOffsets(differenceInCalendarDays(end, start))) {
      const at = set(addDays(start, off), {
        hours: time.hour,
        minutes: time.minute,
        seconds: 0,
        milliseconds: 0,
      });
      if (at <= now || at > end) continue;
      byDay.set(at.getTime(), [...(byDay.get(at.getTime()) ?? []), l]);
    }
  }
  return [...byDay]
    .sort(([a], [b]) => a - b)
    .map(([t, due]) => {
      // The oldest log due that day is the one the notification's "It's gone" closes
      const sorted = [...due].sort((a, b) => a.log.date.localeCompare(b.log.date));
      return { date: new Date(t), ...text(sorted, new Date(t)), logId: sorted[0].log.id };
    });
};
