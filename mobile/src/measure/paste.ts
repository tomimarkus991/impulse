import { isAfter, isSameDay, startOfDay } from "date-fns";
import { ymd } from "../workout/guardrails/history";
import { KG_MAX, KG_MIN, parseKg } from "./display";

/** One pasted line and what became of it */
export type PasteLine = { line: string } & (
  | { kind: "ok"; day: Date; kg: number }
  | { kind: "dup"; day: Date; kg: number; reason: "already there" | "twice in the list" }
  | { kind: "bad"; reason: "no year" | "can't read" | "in the future" | "kg out of range" }
);

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const month = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

/** A real calendar day, or null for one like 30 Feb */
const realDay = (y: number, m: number, d: number) => {
  const date = new Date(y, m - 1, d);
  return m >= 1 && date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
    ? date
    : null;
};

/** The day a date part names: a Date, "no year" when it names a day without one, or null */
const readDay = (text: string): Date | "no year" | null => {
  const t = text.trim().replace(/[,;]+$/, "");
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(t);
  if (m) return realDay(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
  if (m) return realDay(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2})\.?\s+([a-z]+)\.?,?\s+(\d{4})$/i.exec(t);
  if (m && month(m[2])) return realDay(+m[3], month(m[2]), +m[1]);
  m = /^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(t);
  if (m && month(m[1])) return realDay(+m[3], month(m[1]), +m[2]);
  if (/^\d{1,2}[-/.]\d{1,2}\.?$/.test(t)) return "no year";
  if (/^\d{1,2}\.?\s+[a-z]+\.?$/i.test(t) || /^[a-z]+\.?\s+\d{1,2}$/i.test(t)) {
    return month(t.replace(/[^a-z]/gi, "")) ? "no year" : null;
  }
  return null;
};

/**
 * Pasted weigh-ins, one per line: a date (2022-01-14, 14.01.2022, 14/01/2022, 14 Jan 2022,
 * Jan 14 2022) then kg (78.4, 78,4, 78.4 kg), split by spaces, a tab, a comma or a semicolon.
 * Each non-blank line comes back as ok, a duplicate (a day already logged, or given twice), or
 * bad with the reason. `existing` are the weigh-ins already saved.
 */
export const parseWeighInPaste = (
  text: string,
  existing: { at: string }[],
  now: Date
): PasteLine[] => {
  const logged = new Set(existing.map(w => ymd(new Date(w.at))));
  const seen = new Set<string>();
  const today = startOfDay(now);
  return text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .map((line): PasteLine => {
      const m = /^(.*?)[\s,;]+(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kg)?$/i.exec(line);
      if (!m) return { line, kind: "bad", reason: "can't read" };
      const day = readDay(m[1]);
      if (day === "no year") return { line, kind: "bad", reason: "no year" };
      if (!day) return { line, kind: "bad", reason: "can't read" };
      if (isAfter(day, today) && !isSameDay(day, today)) {
        return { line, kind: "bad", reason: "in the future" };
      }
      const kg = parseKg(m[2], KG_MIN, KG_MAX);
      if (kg == null) return { line, kind: "bad", reason: "kg out of range" };
      const key = ymd(day);
      if (logged.has(key)) return { line, kind: "dup", day, kg, reason: "already there" };
      if (seen.has(key)) return { line, kind: "dup", day, kg, reason: "twice in the list" };
      seen.add(key);
      return { line, kind: "ok", day, kg };
    });
};
