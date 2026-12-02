import React, { createContext, useContext, useState, ReactNode } from "react";
import { SelectEvent, SelectPreset } from "../db/types";
import { loadWorkoutStatuses } from "../db/workoutSession";
import { syncUnfinishedReminder } from "../workout/unfinishedReminder";

type ContextType = {
  events: Map<string, SelectEvent[]>;
  setEvents: React.Dispatch<React.SetStateAction<Map<string, SelectEvent[]>>>;
  presets: SelectPreset[];
  setPresets: React.Dispatch<React.SetStateAction<SelectPreset[]>>;
  /** Bumped when the whole database is replaced, so loaders refetch */
  dataVersion: number;
  reloadEvents: () => void;
  /** eventId → workout status, for the ✓ mark and the event modal */
  workoutStatus: Map<number, string>;
  reloadWorkoutStatus: () => Promise<void>;
};

const Context = createContext<ContextType | undefined>(undefined);

export const EventProvider = ({ children }: { children: ReactNode }) => {
  const [events, setEvents] = useState<Map<string, SelectEvent[]>>(new Map());
  const [presets, setPresets] = useState<SelectPreset[]>([]);
  const [dataVersion, setDataVersion] = useState(0);
  const [workoutStatus, setWorkoutStatus] = useState<Map<number, string>>(new Map());

  // Every start, finish and discard reloads the statuses, so the 6-hour reminder follows here too
  const reloadWorkoutStatus = async () => {
    setWorkoutStatus(await loadWorkoutStatuses());
    syncUnfinishedReminder();
  };

  const reloadEvents = () => {
    setEvents(new Map());
    setDataVersion(version => version + 1);
    reloadWorkoutStatus();
  };

  return (
    <Context.Provider
      value={{
        events,
        setEvents,
        presets,
        setPresets,
        dataVersion,
        reloadEvents,
        workoutStatus,
        reloadWorkoutStatus,
      }}
    >
      {children}
    </Context.Provider>
  );
};

export const useEvent = () => {
  const context = useContext(Context);
  if (!context) {
    throw new Error("useEvent must be used within a EventProvider");
  }
  return context;
};
