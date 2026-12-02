import type { ExerciseKind, LoadStyle } from "../db/types";
import type { SegmentDraft } from "./types";

const value = (s: SegmentDraft, kind: ExerciseKind) => {
  const side = s.side === "left" ? "L" : s.side === "right" ? "R" : "";
  const n =
    kind === "reps"
      ? s.kind === "negative" && s.seconds
        ? `${s.reps ?? 0} × ${s.seconds} s`
        : `${s.reps ?? 0}`
      : kind === "time"
        ? `${s.seconds ?? 0} s`
        : `${Math.round((s.seconds ?? 0) / 60)} min`;
  const suffix = s.kind === "partial" ? " partial" : s.kind === "negative" ? " negative" : "";
  return `${n}${side}${suffix}`;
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

/** Ghost/confirmed set text: "8 · +14 kg", "12 · Gornation heavy ×2", "5L 5R", "9 + 3 (Gornation heavy)". */
export const formatSet = (
  segments: SegmentDraft[],
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  const loads = segments.map(s => load(s, loadStyle, bandNames));
  const sameLoad = loads.every(l => l === loads[0]);
  const sideBySide =
    segments.every(s => s.side !== "both") && segments.every(s => s.kind === "full");

  if (sameLoad) {
    const values = segments.map(s => value(s, kind)).join(sideBySide ? " " : " + ");
    return loads[0] ? `${values} · ${loads[0]}` : values;
  }
  return segments
    .map((s, i) => (loads[i] ? `${value(s, kind)} (${loads[i]})` : value(s, kind)))
    .join(" + ");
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
