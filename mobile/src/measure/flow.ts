import { signed } from "./display";
import { addDays } from "date-fns";
import { MEASURE_EVERY_DAYS, measuredCm, readingsApart, round1, type SiteEntry } from "./rules";
import { orderSites, SITE_KEYS, siteOf, sidesOf, type Side, type SiteKey } from "./sites";

/** The measure flow's steps (spec 8 §3.3). A site step points into `picked` */
export type Step = "pick" | "pump" | "weight" | { site: number; pass: 1 | 2 } | "summary";
export type Reading = { cm: number | null; cm2: number | null };
type ValueKey = `${SiteKey}.${Side}`;

export type FlowState = {
  step: Step;
  picked: SiteKey[];
  values: Partial<Record<ValueKey, Reading>>;
  pumped: boolean;
  weighInKg: number | null;
  /** The site a Redo runs again, and its readings before, so leaving the redo keeps them */
  redo?: SiteKey;
  redoBefore?: Partial<Record<ValueKey, Reading>>;
  /** "Measure once more" has run, so the summary offers it no more */
  pass2: boolean;
  /** Something was typed, so leaving asks first */
  dirty: boolean;
  /** Measured on a past day: no pump check, since it only knows about today */
  past?: boolean;
};

export type FlowAction =
  | { type: "toggle"; site: SiteKey }
  | { type: "next" }
  | { type: "back" }
  | { type: "measureAnyway" }
  | { type: "setWeight"; kg: number | null }
  | { type: "setValue"; site: SiteKey; side: Side; cm: number | null }
  | { type: "skipSite" }
  | { type: "measureAgain" }
  | { type: "redo"; site: SiteKey }
  /** The day picked on the first step: past or not, and that day's weigh-in to start from */
  | { type: "setDay"; past: boolean; kg: number | null };

export const STEP_COUNT = 5;

/** 1 to 5 for the header: every site is step 4 */
export const stepNumber = (step: Step) =>
  typeof step === "object" ? 4 : { pick: 1, pump: 2, weight: 3, summary: 5 }[step];

const keyOf = (site: SiteKey, side: Side): ValueKey => `${site}.${side}`;

export const initialFlow = (picked: SiteKey[], todayKg: number | null): FlowState => ({
  step: "pick",
  picked: orderSites(picked),
  values: {},
  pumped: false,
  weighInKg: todayKg,
  pass2: false,
  dirty: false,
});

const siteStep = (s: FlowState) => (typeof s.step === "object" ? s.step : null);

/** This pass's reading of every side of the site cleared (cm on pass 1, cm2 on pass 2) */
const clearPass = (values: FlowState["values"], site: SiteKey, pass: 1 | 2) => {
  const out = { ...values };
  for (const side of sidesOf(site)) {
    const r = out[keyOf(site, side)];
    if (r) out[keyOf(site, side)] = pass === 1 ? { ...r, cm: null } : { ...r, cm2: null };
  }
  return out;
};

const readingsOf = (values: FlowState["values"], site: SiteKey) =>
  Object.fromEntries(sidesOf(site).map(side => [keyOf(site, side), values[keyOf(site, side)]]));

/** Back to the summary from a redo, with the site's readings as they were before it */
const leaveRedo = (s: FlowState): FlowState => {
  const { redo, redoBefore, ...rest } = s;
  return { ...rest, step: "summary", values: { ...s.values, ...redoBefore } };
};

const forward = (s: FlowState): FlowState => {
  const at = siteStep(s);
  if (!at) return s;
  if (s.redo) {
    const { redo, redoBefore, ...rest } = s;
    return { ...rest, step: "summary" };
  }
  const last = at.site >= s.picked.length - 1;
  return { ...s, step: last ? "summary" : { site: at.site + 1, pass: at.pass } };
};

export const flowReducer = (s: FlowState, a: FlowAction): FlowState => {
  switch (a.type) {
    case "toggle": {
      if (s.step !== "pick") return s;
      const picked = s.picked.includes(a.site)
        ? s.picked.filter(k => k !== a.site)
        : orderSites([...s.picked, a.site]);
      return { ...s, picked };
    }
    case "next":
      if (s.step === "pick")
        return s.picked.length ? { ...s, step: s.past ? "weight" : "pump" } : s;
      if (s.step === "pump") return { ...s, step: "weight" };
      if (s.step === "weight") return { ...s, step: { site: 0, pass: 1 } };
      return forward(s);
    case "measureAnyway":
      return s.step === "pump" ? { ...s, pumped: true, step: "weight" } : s;
    case "back": {
      if (s.step === "pump") return { ...s, step: "pick" };
      if (s.step === "weight") return { ...s, step: s.past ? "pick" : "pump" };
      if (s.step === "summary")
        return { ...s, step: { site: s.picked.length - 1, pass: s.pass2 ? 2 : 1 } };
      const at = siteStep(s);
      if (!at) return s;
      if (s.redo) return leaveRedo(s);
      if (at.site > 0) return { ...s, step: { site: at.site - 1, pass: at.pass } };
      if (at.pass === 1) return { ...s, step: "weight" };
      // Back out of "Measure once more" before typing anything: it can be offered again
      const anyCm2 = Object.values(s.values).some(r => r?.cm2 != null);
      return { ...s, step: "summary", pass2: anyCm2 };
    }
    case "setDay":
      return s.step === "pick" ? { ...s, past: a.past, pumped: false, weighInKg: a.kg } : s;
    case "setWeight":
      // Skipping clears the weight but types nothing, so leaving still needs no question
      return { ...s, weighInKg: a.kg, dirty: s.dirty || a.kg != null };
    case "setValue": {
      const at = siteStep(s);
      if (!at) return s;
      const k = keyOf(a.site, a.side);
      const r = s.values[k] ?? { cm: null, cm2: null };
      const next = at.pass === 1 ? { ...r, cm: a.cm } : { ...r, cm2: a.cm };
      return { ...s, values: { ...s.values, [k]: next }, dirty: true };
    }
    case "skipSite": {
      const at = siteStep(s);
      if (!at) return s;
      if (s.redo) return leaveRedo(s);
      return forward({ ...s, values: clearPass(s.values, s.picked[at.site], at.pass) });
    }
    case "measureAgain":
      if (s.step !== "summary" || s.pass2) return s;
      return { ...s, pass2: true, step: { site: 0, pass: 2 } };
    case "redo": {
      const i = s.picked.indexOf(a.site);
      if (s.step !== "summary" || i < 0) return s;
      // Measured twice, the second reading is replaced; measured once, that one reading is
      const pass = sidesOf(a.site).some(side => s.values[keyOf(a.site, side)]?.cm2 != null) ? 2 : 1;
      return {
        ...s,
        redo: a.site,
        redoBefore: readingsOf(s.values, a.site),
        values: clearPass(s.values, a.site, pass),
        step: { site: i, pass },
      };
    }
  }
};

export type DraftValue = { site: SiteKey; side: Side; cm: number; cm2: number | null };

/**
 * The readings to save, for the sites still picked, top to bottom. A site skipped on pass 1 but
 * measured on pass 2 has that one reading.
 */
export const draftValues = (s: FlowState): DraftValue[] =>
  s.picked.flatMap(site =>
    sidesOf(site).flatMap(side => {
      const r = s.values[keyOf(site, side)];
      const cm = r?.cm ?? r?.cm2 ?? null;
      if (cm == null) return [];
      return [{ site, side, cm, cm2: r?.cm != null ? (r.cm2 ?? null) : null }];
    })
  );

/** The latest non-pumped value of a site's side: the grey "last time" and the summary's base */
export const lastCalm = (entries: SiteEntry[], site: SiteKey, side: Side) => {
  const last = entries
    .filter(e => e.site === site && e.side === side && !e.pumped)
    .sort((a, b) => a.at.localeCompare(b.at))
    .at(-1);
  return last ? { cm: measuredCm(last), at: last.at } : null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_DAYS = 30.44;

/**
 * How far a spot may move since its last calm value before the summary asks to measure again:
 * 5% up to 4 weeks, 1.5% more for each month after, at most 15%, and never under 1 cm. A long gap
 * leaves room for real change; a typo or a wrong tape spot still stands out.
 */
export const jumpLimit = (lastCm: number, lastAt: string, now: Date) => {
  const days = (now.getTime() - new Date(lastAt).getTime()) / DAY_MS;
  const extraMonths = Math.max(0, days - 28) / MONTH_DAYS;
  const pct = Math.min(0.15, 0.05 + 0.015 * extraMonths);
  return Math.max(1, lastCm * pct);
};

export type SummaryRow = {
  site: SiteKey;
  side: Side;
  label: string;
  cm: number;
  /** Against the last non-pumped value; null for a first */
  change: number | null;
  /** The two readings' gap when it is over 1.0 cm */
  apart: number | null;
  /** When the change is past jumpLimit: the last calm value's time, for "since 16 Sep" */
  jumpSince: string | null;
};

const SIDE_ORDER: Side[] = ["none", "left", "right"];
const SIDE_TAG: Record<Side, string> = { none: "", left: " L", right: " R" };

/** `pumped`: this session is within a day of training, so no jump warning (it is left out of change) */
export const summaryRows = (
  values: DraftValue[],
  entries: SiteEntry[],
  now: Date,
  pumped: boolean
): SummaryRow[] =>
  [...values]
    .sort(
      (a, b) =>
        SITE_KEYS.indexOf(a.site) - SITE_KEYS.indexOf(b.site) ||
        SIDE_ORDER.indexOf(a.side) - SIDE_ORDER.indexOf(b.side)
    )
    .map(v => {
      const cm = measuredCm(v);
      const prev = lastCalm(entries, v.site, v.side);
      const change = prev ? round1(cm - prev.cm) : null;
      const jumped =
        prev != null &&
        change != null &&
        !pumped &&
        Math.abs(change) >= jumpLimit(prev.cm, prev.at, now);
      return {
        site: v.site,
        side: v.side,
        label: siteOf(v.site).label + SIDE_TAG[v.side],
        cm,
        change,
        apart: readingsApart(v.cm, v.cm2),
        jumpSince: jumped ? prev.at : null,
      };
    });

/**
 * The saved screen's big number: the spot that moved most since its last calm value, with that
 * value's time. None for a pumped session (left out of change) or when nothing has a change yet.
 */
export const biggestChange = (rows: SummaryRow[], entries: SiteEntry[], pumped: boolean) => {
  if (pumped) return null;
  const top = rows
    .filter(r => r.change != null && r.change !== 0)
    .sort((a, b) => Math.abs(b.change!) - Math.abs(a.change!))[0];
  const since = top && lastCalm(entries, top.site, top.side);
  return top && since ? { label: top.label, change: top.change!, since: since.at } : null;
};

/** When the card starts asking again (measureDue's rhythm) */
export const nextCheck = (now: Date) => addDays(now, MEASURE_EVERY_DAYS);

/** "Weight −1.2 kg · Waist −2.0 cm" when both changed, no verdict (spec 8 §3.7) */
export const weightAndWaist = (weight: number | null, waist: number | null) => {
  if (weight == null || waist == null || round1(weight) === 0 || round1(waist) === 0) return null;
  return `Weight ${signed(weight)} kg · Waist ${signed(waist)} cm`;
};

/** "3 h ago" inside the pump window, "2 days ago" after it */
export const trainedAgo = (hours: number) => {
  if (hours < 1) return "under an hour ago";
  if (hours < 24) return `${Math.round(hours)} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
};

/** The instruction split around where the tape goes, so that part can be bold */
export const keyPhrase = (instruction: string): [string, string, string] => {
  const m = /\b(at|around|just below|halfway)\b[^.,]*/.exec(instruction);
  if (!m) return [instruction, "", ""];
  return [instruction.slice(0, m.index), m[0], instruction.slice(m.index + m[0].length)];
};
