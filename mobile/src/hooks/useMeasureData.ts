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

const loadAll = (): MeasureData => ({
  weighIns: loadWeighIns(),
  sessions: loadSessions(),
  entries: loadSiteEntries(),
  now: new Date(),
});

/**
 * Weigh-ins, sessions and readings, reloaded on focus and whenever one is saved or deleted. The
 * reads are synchronous, so the first render already has them and the row doesn't pop in.
 */
export const useMeasureData = () => {
  const [data, setData] = useState<MeasureData | null>(loadAll);
  useFocusEffect(
    useCallback(() => {
      const load = () => setData(loadAll());
      load();
      const off = onMeasureChange(load);
      return () => {
        off();
      };
    }, [])
  );
  return data;
};
