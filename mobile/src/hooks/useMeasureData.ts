import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { loadSessions, loadSiteEntries, loadWeighIns, onMeasureChange } from "../db/measurements";
import type { SelectMeasurementSession, SelectWeighIn } from "../db/types";
import type { SiteEntry } from "../measure/rules";

export type MeasureData = {
  /** Newest first */
  weighIns: SelectWeighIn[];
  /** Newest first */
  sessions: SelectMeasurementSession[];
  /** Oldest first */
  entries: (SiteEntry & { sessionId: string })[];
  now: Date;
};

/** Weigh-ins, sessions and readings, reloaded on focus and whenever one is saved or deleted */
export const useMeasureData = () => {
  const [data, setData] = useState<MeasureData | null>(null);
  useFocusEffect(
    useCallback(() => {
      const load = () =>
        setData({
          weighIns: loadWeighIns(),
          sessions: loadSessions(),
          entries: loadSiteEntries(),
          now: new Date(),
        });
      load();
      const off = onMeasureChange(load);
      return () => {
        off();
      };
    }, [])
  );
  return data;
};
