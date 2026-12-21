import { differenceInCalendarDays, format } from "date-fns";
import { changeSinceLast, measuredCm, round1, type SiteEntry } from "./rules";
import { SITES, sidesOf, type Side, type SiteKey } from "./sites";

/** "today", "yesterday", "Sat 13 Dec", or "Tue 8 Feb 2022" outside this year */
export const relativeDay = (at: string | Date, now: Date) => {
  const days = differenceInCalendarDays(now, new Date(at));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  const d = new Date(at);
  return format(d, d.getFullYear() === now.getFullYear() ? "EEE d MMM" : "EEE d MMM yyyy");
};

/** "today 08:12": the card's weight line and the sheet's overline */
export const dayAndTime = (at: string | Date, now: Date) =>
  `${relativeDay(at, now)} ${format(new Date(at), "HH:mm")}`;

/** "+0.5", "−0.2" (a real minus sign), "±0" */
export const signed = (n: number) => {
  const r = round1(n);
  if (r === 0) return "±0";
  return r > 0 ? `+${r.toFixed(1)}` : `−${Math.abs(r).toFixed(1)}`;
};

export const GAIN = "#30D158";
export const LOSS = "#FF9F0A";
export const SAME = "#8e8e93";
/** Green for more, amber for less, grey for no change */
export const changeColor = (n: number) => {
  const r = round1(n);
  return r > 0 ? GAIN : r < 0 ? LOSS : SAME;
};

/** "since Sat" within the last week, else "since 16 Nov"; a weigh-in earlier today reads "since 07:30" */
export const sinceWhen = (at: string, now: Date) => {
  const days = differenceInCalendarDays(now, new Date(at));
  if (days === 0) return `since ${format(new Date(at), "HH:mm")}`;
  if (days === 1) return "since yesterday";
  return `since ${format(new Date(at), days < 7 ? "EEE" : "d MMM")}`;
};

/** "−0.2 since Sat": the weigh-in sheet's line against the latest weigh-in */
export const changeSince = (kg: number, prev: { kg: number; at: string }, now: Date) =>
  `${signed(kg - prev.kg)} ${sinceWhen(prev.at, now)}`;

/** "7-day avg 78.4 · −0.3/week", leaving out the parts that are null (null when both are) */
export const trendSummary = (t: { average: number | null; weekly: number | null }) => {
  const parts = [
    t.average != null ? `7-day avg ${t.average.toFixed(1)}` : null,
    t.weekly != null ? `${signed(t.weekly)}/week` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
};

/** "36.5 / 36.6" (left / right), a dash for a side with no reading */
export const sidedValue = (left: number | null, right: number | null) =>
  `${left?.toFixed(1) ?? "–"} / ${right?.toFixed(1) ?? "–"}`;

/** The latest value of a site's side: from a non-pumped session if there is one, else the latest */
export const latestCm = (entries: SiteEntry[], site: SiteKey, side: Side) => {
  const list = entries
    .filter(e => e.site === site && e.side === side)
    .sort((a, b) => a.at.localeCompare(b.at));
  const last = list.filter(e => !e.pumped).at(-1) ?? list.at(-1);
  return last ? measuredCm(last) : null;
};

export type CardRow = { key: SiteKey; label: string; value: string; change: number | null };

/**
 * One Progress-card row per measured site, top to bottom. Sided sites show left and right and no
 * change figure (two changes don't fit a row; the history shows them).
 */
export const cardRows = (entries: SiteEntry[]): CardRow[] =>
  SITES.filter(s => entries.some(e => e.site === s.key)).map(s => {
    if (s.sided) {
      const [l, r] = sidesOf(s.key).map(side => latestCm(entries, s.key, side));
      return { key: s.key, label: s.label, value: sidedValue(l, r), change: null };
    }
    const cm = latestCm(entries, s.key, "none");
    return {
      key: s.key,
      label: s.label,
      value: cm?.toFixed(1) ?? "–",
      change: changeSinceLast(entries, s.key, "none")?.change ?? null,
    };
  });

/** "Last measured 14 Dec" */
export const lastMeasured = (at: string) => `Last measured ${format(new Date(at), "d MMM")}`;

/** "Measure · 4 weeks since last", from the last non-pumped session */
export const dueLabel = (lastAt: string, now: Date) => {
  const weeks = Math.floor(differenceInCalendarDays(now, new Date(lastAt)) / 7);
  return `Measure · ${weeks} ${weeks === 1 ? "week" : "weeks"} since last`;
};

/**
 * The trend line's points in a w × h box: x by day, y by kg (higher kg higher up), `pad` kept free
 * on every side so the end dot isn't clipped. A flat line sits in the middle.
 */
export const sparkPoints = (
  points: { day: Date; average: number }[],
  w: number,
  h: number,
  pad: number
) => {
  if (points.length < 2) return [];
  const first = points[0].day;
  const span = Math.max(differenceInCalendarDays(points.at(-1)!.day, first), 1);
  const lo = Math.min(...points.map(p => p.average));
  const hi = Math.max(...points.map(p => p.average));
  return points.map(p => ({
    x: round1(pad + (differenceInCalendarDays(p.day, first) / span) * (w - 2 * pad)),
    y: round1(hi === lo ? h / 2 : pad + ((hi - p.average) / (hi - lo)) * (h - 2 * pad)),
  }));
};

export const KG_MIN = 20;
export const KG_MAX = 300;
/** Where − / + start from on an empty kg field */
export const KG_FALLBACK = 70;

/** A typed kg ("78,2" too), rounded to one decimal, or null when empty or out of range */
export const parseKg = (text: string, min = KG_MIN, max = KG_MAX) => {
  if (text.trim() === "") return null;
  const n = Number(text.replace(",", "."));
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return round1(n);
};

/** One − / + tap: 0.1 kg from the value (or the fallback), kept in range */
export const stepKg = (value: number | null, delta: number, min = KG_MIN, max = KG_MAX) =>
  Math.min(max, Math.max(min, round1((value ?? KG_FALLBACK) + delta)));

/** The latest weigh-in at or before a time; `weighIns` newest first */
const kgAt = (weighIns: { at: string; kg: number }[], at: string) =>
  weighIns.find(w => w.at <= at)?.kg ?? null;

/**
 * History's weight and waist change (spec 8 §3.7): between the last two non-pumped sessions, the
 * weight being the weigh-in at or before each. `weighIns` newest first.
 */
export const historyChanges = (
  weighIns: { at: string; kg: number }[],
  sessions: { at: string; pumped: boolean }[],
  entries: SiteEntry[]
) => {
  const calm = sessions
    .filter(s => !s.pumped)
    .map(s => s.at)
    .sort();
  if (calm.length < 2) return { weight: null, waist: null };
  const [prevAt, lastAt] = calm.slice(-2);
  const [prevKg, lastKg] = [kgAt(weighIns, prevAt), kgAt(weighIns, lastAt)];
  // Waist from the same two sessions, so both numbers cover the same stretch of time
  const waistAt = (at: string) => {
    const e = entries.find(x => x.site === "waist" && x.side === "none" && x.at === at);
    return e ? measuredCm(e) : null;
  };
  const [prevWaist, lastWaist] = [waistAt(prevAt), waistAt(lastAt)];
  return {
    weight: prevKg != null && lastKg != null ? round1(lastKg - prevKg) : null,
    waist: prevWaist != null && lastWaist != null ? round1(lastWaist - prevWaist) : null,
  };
};

export type SiteHistoryRow = { sessionId: string; at: string; pumped: boolean; value: string };

/** Every session that measured a site, newest first: "36.5 / 36.6" (left / right) or "101.0" */
export const siteHistory = (
  entries: (SiteEntry & { sessionId: string })[],
  site: SiteKey
): SiteHistoryRow[] => {
  const sided = SITES.find(s => s.key === site)?.sided ?? false;
  const bySession = new Map<string, (SiteEntry & { sessionId: string })[]>();
  for (const e of entries.filter(x => x.site === site)) {
    bySession.set(e.sessionId, [...(bySession.get(e.sessionId) ?? []), e]);
  }
  return [...bySession.entries()]
    .map(([sessionId, list]) => {
      const cm = (side: Side) => {
        const e = list.find(x => x.side === side);
        return e ? measuredCm(e) : null;
      };
      return {
        sessionId,
        at: list[0].at,
        pumped: list[0].pumped,
        value: sided ? sidedValue(cm("left"), cm("right")) : (cm("none")?.toFixed(1) ?? "–"),
      };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
};
