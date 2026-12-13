import { addDays, format, set, startOfDay } from "date-fns";
import type { SelectEvent } from "../db/types";
import { dayOfLabel, eventDays } from "../utils/eventSpan";

export const DIGEST_HOUR = 10;
export const DIGEST_MINUTE = 0;
export const DIGEST_WINDOW_DAYS = 30;

export type DigestTime = {
  hour: number;
  minute: number;
};

export type Digest = {
  date: Date;
  body: string;
};

const DAY_KEY = "dd-MM-yyyy";

export const getDigestWindow = (now: Date) => {
  const from = startOfDay(now);

  return { from, to: addDays(from, DIGEST_WINDOW_DAYS) };
};

export const buildDigests = (
  events: SelectEvent[],
  now: Date,
  time: DigestTime = { hour: DIGEST_HOUR, minute: DIGEST_MINUTE }
): Digest[] => {
  // A multi-day event is listed on every day it covers, as "Title · Day 2 of 3"
  const linesByDay = new Map<string, string[]>();

  for (const event of [...events].sort((a, b) => a.start.localeCompare(b.start))) {
    for (let i = 0; i < eventDays(event); i++) {
      const day = addDays(new Date(event.start), i);
      const dayKey = format(day, DAY_KEY);
      const label = dayOfLabel(event, day);
      const title = event.title || "Event";
      linesByDay.set(dayKey, [
        ...(linesByDay.get(dayKey) ?? []),
        label ? `${title} · ${label}` : title,
      ]);
    }
  }

  const { from } = getDigestWindow(now);
  const digests: Digest[] = [];

  for (let i = 0; i < DIGEST_WINDOW_DAYS; i++) {
    const day = addDays(from, i);
    const lines = linesByDay.get(format(day, DAY_KEY));

    if (!lines) continue;

    const date = set(day, {
      hours: time.hour,
      minutes: time.minute,
      seconds: 0,
      milliseconds: 0,
    });

    if (date <= now) continue;

    digests.push({
      date,
      body: lines.join(", "),
    });
  }

  return digests;
};
