import type { ExerciseKind, LoadStyle } from "../db/types";
import { formatSeconds } from "./formatTarget";
import { formatRun } from "./run";
import type { SegmentDraft } from "./types";

/** A segment's number with its unit, without the side: "8", "30 s", "2 min" */
const amount = (s: SegmentDraft, kind: ExerciseKind) => {
  // A warm-up timer set has seconds and no reps, whatever the exercise's kind
  const secondsOnly = s.reps == null && (s.seconds ?? 0) > 0 && s.kind === "full";
  const n =
    secondsOnly && kind !== "duration"
      ? formatSeconds(s.seconds!)
      : kind === "reps"
        ? s.kind === "negative" && s.seconds
          ? `${s.reps ?? 0} × ${s.seconds} s`
          : `${s.reps ?? 0}`
        : kind === "time"
          ? formatSeconds(s.seconds ?? 0)
          : `${Math.round((s.seconds ?? 0) / 60)} min`;
  return n;
};

const value = (s: SegmentDraft, kind: ExerciseKind) => {
  const side = s.side === "left" ? "L" : s.side === "right" ? "R" : "";
  const suffix = s.kind === "partial" ? " partial" : s.kind === "negative" ? " negative" : "";
  return `${amount(s, kind)}${side}${suffix}`;
};

/**
 * Full per-side segments, all of them. Counts read "5L 5R"; a time has a unit, so the side goes
 * in front ("L 30 s · R 45 s"), and the same time on one left and one right is "30 s each side".
 */
const sideValues = (segments: SegmentDraft[], kind: ExerciseKind) => {
  const amounts = segments.map(s => amount(s, kind));
  if (amounts.every(a => /^\d+$/.test(a))) return segments.map(s => value(s, kind)).join(" ");
  const [a, b] = segments;
  if (segments.length === 2 && a.side !== b.side && amounts[0] === amounts[1])
    return `${amounts[0]} each side`;
  return segments.map((s, i) => `${s.side === "left" ? "L" : "R"} ${amounts[i]}`).join(" · ");
};

const loadParts = (
  s: Pick<SegmentDraft, "loadKg" | "bands">,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  const parts: string[] = [];
  if (s.loadKg) parts.push(loadStyle === "bodyweight" ? `+${s.loadKg} kg` : `${s.loadKg} kg`);
  for (const b of s.bands) {
    const name = bandNames.get(b.equipmentId) ?? "band";
    parts.push(b.wraps === 2 ? `${name} ×2` : name);
  }
  return parts;
};

const load = (s: SegmentDraft, loadStyle: LoadStyle, bandNames: Map<string, string>) =>
  loadParts(s, loadStyle, bandNames).join(" + ");

/**
 * Differing loads of a per-side set, LEFT then RIGHT: "10/12 kg", "+10/12 kg", "Gornation heavy / —".
 * Null unless each side has one load throughout.
 */
const sideLoads = (
  segments: SegmentDraft[],
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  const [left, right] = (["left", "right"] as const).map(side => {
    const own = segments.filter(s => s.side === side);
    const loads = own.map(s => load(s, loadStyle, bandNames));
    return own.length && loads.every(l => l === loads[0]) ? own[0] : null;
  });
  if (!left || !right) return null;
  if (left.loadKg && right.loadKg && !left.bands.length && !right.bands.length) {
    const plus = loadStyle === "bodyweight" ? "+" : "";
    return `${plus}${left.loadKg}/${right.loadKg} kg`;
  }
  const text = (s: SegmentDraft) => load(s, loadStyle, bandNames) || "—";
  return `${text(left)} / ${text(right)}`;
};

/**
 * A set as what was done and the load it shared: `{ what: "5 + 1 × 4 s negative", load: "+60 kg" }`.
 * Load is "" when there is none, or when segments differ ("9 (+10 kg) + 3" stays in `what`).
 */
export const formatSetParts = (
  segments: SegmentDraft[],
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  // A run or ride is one segment: "5.2 km · 26:10 · 11.9 km/h · 148 bpm"
  if (kind === "distance") return { what: segments[0] ? formatRun(segments[0]) : "—", load: "" };
  const loads = segments.map(s => load(s, loadStyle, bandNames));
  const sameLoad = loads.every(l => l === loads[0]);
  const sideBySide =
    segments.every(s => s.side !== "both") && segments.every(s => s.kind === "full");

  if (sameLoad)
    return {
      what: sideBySide ? sideValues(segments, kind) : segments.map(s => value(s, kind)).join(" + "),
      load: loads[0] ?? "",
    };
  const sides = sideBySide ? sideLoads(segments, loadStyle, bandNames) : null;
  if (sides) return { what: sideValues(segments, kind), load: sides };
  return {
    what: segments
      .map((s, i) => (loads[i] ? `${value(s, kind)} (${loads[i]})` : value(s, kind)))
      .join(" + "),
    load: "",
  };
};

/** Ghost/confirmed set text: "8 · +14 kg", "12 · Gornation heavy ×2", "5L 5R", "5L 5R · 10/12 kg", "9 + 3 (Gornation heavy)". */
export const formatSet = (
  segments: SegmentDraft[],
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  const { what, load: shared } = formatSetParts(segments, kind, loadStyle, bandNames);
  return shared ? `${what} · ${shared}` : what;
};

/** The set editor's load line: "+20 kg · Medium band", "Bodyweight" / "No weight" when empty. */
export const formatLoad = (
  l: { loadKg: number | null; bands: SegmentDraft["bands"] },
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  const parts = loadParts(l, loadStyle, bandNames);
  if (parts.length) return parts.join(" · ");
  return loadStyle === "bodyweight" ? "Bodyweight" : "No weight";
};

/**
 * Splits a reps set's text after its leading count, so the row can put a small "reps" there:
 * `"8 · +14 kg"` → `{ count: "8", rest: " · +14 kg" }`. Null when the text doesn't start with a
 * plain count (`"5L 5R"`, `"2 × 5 s negative"`, `"—"`).
 */
export const splitLeadingReps = (text: string) => {
  const m = text.match(/^(\d+)(?=$| [·+])/);
  return m ? { count: m[1], rest: text.slice(m[1].length) } : null;
};

/**
 * Splits a per-side reps set's text into its two counts, so the row can colour each side:
 * `"15L 12R · 6.5 kg"` → `[{ count: "15", side: "left", text: "15L" }, { …right }, " · 6.5 kg"]`.
 * Null for anything else (one count, partials, negatives).
 */
export const splitSideReps = (text: string) => {
  const m = text.match(/^(\d+)([LR]) (\d+)([LR])(?=$| ·)/);
  if (!m || m[2] === m[4]) return null;
  const part = (count: string, s: string) => ({
    count,
    side: s === "L" ? ("left" as const) : ("right" as const),
    text: `${count}${s}`,
  });
  return [part(m[1], m[2]), part(m[3], m[4]), text.slice(m[0].length)] as const;
};

/** One run of a per-side time's text; `dim` is the small grey part ("each side", "L ", "R ") */
export type TimePart = { text: string; dim: boolean };

/**
 * Splits a per-side time's text so the row can grey the side words: "2 min each side · 10 kg",
 * "L 30 s · R 45 s". The last part is whatever follows (a load), maybe "". Null for anything else.
 */
export const splitSideTime = (text: string): TimePart[] | null => {
  const each = text.match(/^(.+?)( each side)(?=$| ·)/);
  if (each)
    return [
      { text: each[1], dim: false },
      { text: each[2], dim: true },
      { text: text.slice(each[0].length), dim: false },
    ];
  const lr = text.match(/^([LR] )(.+?)( · )([LR] )(.+?)(?=$| · )/);
  if (!lr) return null;
  return [
    { text: lr[1], dim: true },
    { text: lr[2], dim: false },
    { text: lr[3], dim: false },
    { text: lr[4], dim: true },
    { text: lr[5], dim: false },
    { text: text.slice(lr[0].length), dim: false },
  ];
};

/**
 * A set for the chart's hold readout: like History, but a plain count says what it counts
 * ("10 reps · +6 kg" rather than "10 · +6 kg").
 */
export const readoutSet = (
  segments: SegmentDraft[],
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  const { what, load } = formatSetParts(segments, kind, loadStyle, bandNames);
  const named =
    kind === "reps" && /^\d+$/.test(what) ? `${what} ${what === "1" ? "rep" : "reps"}` : what;
  return load ? `${named} · ${load}` : named;
};
