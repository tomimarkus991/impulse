import { subDays } from "date-fns";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { loadBodyRows, onBodyLogChange } from "../db/bodyLog";
import { WEEKS_8, type BodyRow } from "../workout/bodySpots";
import { ymd } from "../workout/guardrails/history";

/**
 * The last 8 weeks of pain rows for the Body section and the spot page, with the `now` they were
 * loaded for. Reloads on focus (a workout may have added pain) and when a body log changes.
 */
export const useBodyRows = () => {
  const [data, setData] = useState<{ rows: BodyRow[]; now: Date } | null>(null);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      const load = () => {
        const now = new Date();
        loadBodyRows(ymd(subDays(now, WEEKS_8))).then(rows => {
          if (live) setData({ rows, now });
        });
      };
      load();
      const off = onBodyLogChange(load);
      return () => {
        live = false;
        off();
      };
    }, [])
  );
  return data;
};
