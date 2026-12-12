import { useEffect, useState } from "react";
import { loadBodyLogDates, onBodyLogChange, type BodyLogMark } from "../db/bodyLog";
import { ymd } from "../workout/guardrails/history";

/** yyyy-MM-dd days in [from, to] a body log started on, with their marks; refreshes when a log changes */
export const useBodyLogDays = (from: Date, to: Date) => {
  const [days, setDays] = useState<Map<string, BodyLogMark>>(new Map());
  const f = ymd(from);
  const t = ymd(to);
  useEffect(() => {
    let live = true;
    const load = () =>
      loadBodyLogDates(f, t).then(d => {
        if (live) setDays(d);
      });
    load();
    const off = onBodyLogChange(load);
    return () => {
      live = false;
      off();
    };
  }, [f, t]);
  return days;
};
