import { measuredCm, round1, type SiteEntry } from "../../measure/rules";
import { SITES, type SiteKey } from "../../measure/sites";
import type { GuardrailInput, Warning } from "./types";

/** A left/right gap this big counts (a guess, unverified) */
export const SIDE_GAP_CM = 1.0;

/** One session's gap at a site: the smaller side and by how much, rounded to 0.1 cm */
type Gap = { smaller: "left" | "right"; cm: number };

/** Per non-pumped session with both sides, oldest first */
const gapsOf = (entries: SiteEntry[], site: SiteKey): Gap[] => {
  const byAt = new Map<string, { left?: number; right?: number }>();
  for (const e of entries) {
    if (e.site !== site || e.pumped || e.side === "none") continue;
    byAt.set(e.at, { ...byAt.get(e.at), [e.side]: measuredCm(e) });
  }
  return [...byAt]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([, s]): Gap[] =>
      s.left == null || s.right == null
        ? []
        : [{ smaller: s.left < s.right ? "left" : "right", cm: round1(Math.abs(s.left - s.right)) }]
    );
};

/**
 * One blue warning per sided site whose latest two non-pumped sessions both have the same side
 * smaller by 1.0 cm or more (spec 8 §3.6). Two in a row keeps one sloppy reading from firing it.
 * Not a start card: it matches no exercises, and there is nothing to fix ahead of a workout.
 */
export const sideGapWarnings = (input: GuardrailInput): Warning[] => {
  const entries = input.measurements ?? [];
  if (entries.length === 0) return [];
  return SITES.filter(s => s.sided).flatMap((site): Warning[] => {
    const gaps = gapsOf(entries, site.key);
    if (gaps.length < 2) return [];
    const [prev, last] = gaps.slice(-2);
    if (prev.smaller !== last.smaller) return [];
    if (prev.cm < SIDE_GAP_CM || last.cm < SIDE_GAP_CM) return [];
    const label = site.label;
    const side = last.smaller === "left" ? "Left" : "Right";
    return [
      {
        rule: "sideGap",
        key: `sideGap:${site.key}`,
        severity: "blue",
        subject: label,
        title: `${side} ${label[0].toLowerCase()}${label.slice(1)} ${last.cm.toFixed(1)} cm smaller`,
        reason: "Two measurements in a row. A gap this size can mean one side is doing less work.",
        level: last.cm,
        fix: null,
      },
    ];
  });
};
