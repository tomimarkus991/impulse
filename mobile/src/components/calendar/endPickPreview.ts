import { addDays, differenceInCalendarDays } from "date-fns";
import type { BodyLogMark } from "../../db/bodyLog";
import type { SelectEvent } from "../../db/types";
import type { EndPick } from "../../hooks/EndPickContext";
import { eventDays, spanEnd } from "../../utils/eventSpan";
import { fromYmd, ymd } from "../../workout/guardrails/history";

/** The id of a bar for an event not saved yet */
const NEW_EVENT_ID = -1;

/**
 * The month's bars and day marks with the period being picked drawn as it would be saved: an
 * event's bar from its start to the picked end (in place of its saved bar), or an Unwell log's
 * blankets (a pain log's plasters) on those days only: the others step aside so the period reads
 * on its own.
 */
export const pickPreview = (
  pick: EndPick | null,
  spans: SelectEvent[],
  logDays: Map<string, BodyLogMark>
) => {
  if (!pick) return { spans, logDays };
  const start = fromYmd(pick.start);
  const days = differenceInCalendarDays(fromYmd(pick.end), start) + 1;
  if (pick.mark.kind === "bar") {
    const { title, color, eventId = NEW_EVENT_ID } = pick.mark;
    const others = spans.filter(e => e.id !== eventId);
    if (days <= 1) return { spans: others, logDays };
    const bar: SelectEvent = {
      id: eventId,
      title,
      color,
      locked: false,
      start: start.toISOString(),
      end: spanEnd(start, days).toISOString(),
      presetId: null,
      trip: false,
      busy: false,
    };
    return { spans: [...others, bar], logDays };
  }
  const key = pick.mark.kind === "plaster" ? "pain" : "unwell";
  const marks = new Map<string, BodyLogMark>();
  for (const [day, mark] of logDays) marks.set(day, { ...mark, [key]: false });
  for (let i = 0; i < days; i++) {
    const day = ymd(addDays(start, i));
    marks.set(day, {
      ...(marks.get(day) ?? { pain: false, massage: false, unwell: false }),
      [key]: true,
    });
  }
  return { spans, logDays: marks };
};
