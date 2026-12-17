import { subDays } from "date-fns";
import { MUSCLES } from "../../db/types";
import { MASSAGE_TYPE_LABEL, massageWarns, type MassageType } from "../massage";
import type { PainSpot } from "../setTags";
import { ymd } from "./history";
import { spotLabel } from "./pain";
import { regionOf } from "./regions";
import type { GuardrailInput, PainRow, Warning } from "./types";

/** Regions named in a title before the rest go into "+2 more" */
const NAMED = 3;

const TITLE: Record<MassageType, string> = {
  deep_tissue: "Deep-tissue massage",
  sports: "Sports massage",
  relaxing: "Relaxing massage",
};

/** "traps, upper back", "full body", "chest, biceps, triceps +2 more" */
const areasText = (rows: PainRow[], regions: string[]) => {
  const all = MUSCLES.every(m => rows.some(r => r.kind === "muscle" && r.part === m));
  if (all) return "full body";
  const names = regions.map(region => {
    const r = rows.find(x => regionOf(x) === region)!;
    return spotLabel({ kind: r.kind, part: r.part, side: null } as PainSpot);
  });
  const more = names.length - NAMED;
  return more > 0 ? `${names.slice(0, NAMED).join(", ")} +${more} more` : names.join(", ");
};

/**
 * One amber warning per massage logged yesterday or today that was deep tissue or hard (4 or 5):
 * the massaged regions want a day off. A start card only (startCards matches today's exercises
 * to `regions` and fills the skip); the Progress tab has nothing to fix ahead of a workout.
 */
export const massageWarnings = (input: GuardrailInput): Warning[] => {
  const today = ymd(input.now);
  const yesterday = ymd(subDays(input.now, 1));
  const byLog = new Map<string, PainRow[]>();
  for (const r of input.pain) {
    if (r.reason !== "massage" || !r.logId || !r.massage) continue;
    if (r.date !== today && r.date !== yesterday) continue;
    if (!massageWarns(r.massage.type, r.massage.intensity)) continue;
    byLog.set(r.logId, [...(byLog.get(r.logId) ?? []), r]);
  }
  return [...byLog].map(([logId, rows]): Warning => {
    const first = rows[0];
    const { type, intensity } = first.massage!;
    const regions = [...new Set(rows.map(regionOf))];
    const spot = { kind: first.kind, part: first.part, side: first.side };
    const when = first.date === today ? "today" : "yesterday";
    const typeLabel = MASSAGE_TYPE_LABEL[type as MassageType];
    return {
      rule: "massage",
      key: `massage:${logId}`,
      severity: "amber",
      subject: "Massage",
      title: `${TITLE[type as MassageType] ?? "Massage"} ${when} · ${areasText(rows, regions)}`,
      reason: [typeLabel ?? "Massage", intensity != null ? `intensity ${intensity}` : null]
        .filter(Boolean)
        .join(" · "),
      level: intensity ?? 0,
      massage: { type, intensity, areas: areasText(rows, regions), when },
      fix: { kind: "skip", exerciseIds: [], spot },
      spot,
      regions,
      startOnly: true,
    };
  });
};
