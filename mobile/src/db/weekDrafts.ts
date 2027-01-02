import { addWeeks } from "date-fns";
import { and, gte, lt } from "drizzle-orm";
import { db } from "../../app/_layout";
import { onDataChanged } from "../data/onDataChanged";
import type { SelectPreset } from "./types";
import { eventsTable } from "./schema";

/**
 * The events a week's drafts are made from (the 4 weeks before, for the user's usual days) and
 * checked against (the week itself). A multi-day event that started earlier still covers the
 * week's first days, so the target reaches back a week too.
 */
export const loadDraftWeeks = async (weekStart: Date) => {
  const rows = await db
    .select()
    .from(eventsTable)
    .where(
      and(
        gte(eventsTable.start, addWeeks(weekStart, -4).toISOString()),
        lt(eventsTable.start, addWeeks(weekStart, 1).toISOString())
      )
    );
  const from = weekStart.toISOString();
  return {
    source: rows.filter(e => e.start < from),
    // Before the week: only one still running into it counts
    target: rows.filter(e => e.start >= from || e.end >= from),
  };
};

/** Accepting a draft: a planned event of `preset` from `start` to `end`, like the add sheet's */
export const planDrafts = async (drafts: { preset: SelectPreset; start: Date; end: Date }[]) => {
  if (!drafts.length) return;
  await db.insert(eventsTable).values(
    drafts.map(d => ({
      title: d.preset.title,
      color: d.preset.color,
      presetId: d.preset.id,
      start: d.start.toISOString(),
      end: d.end.toISOString(),
    }))
  );
  onDataChanged();
};
