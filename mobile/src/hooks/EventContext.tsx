import React, { createContext, useContext, useState, ReactNode } from "react";
import { SelectEvent, SelectPreset } from "../db/types";
import { loadWorkoutStatuses } from "../db/workoutSession";
import { syncUnfinishedReminder } from "../workout/unfinishedReminder";
import { rescheduleLightOffers } from "../notifications/lightOfferNotifications";
import { rescheduleNextWorkoutNudge } from "../notifications/nextWorkoutNudge";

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
  /** eventId → readiness 1–5, only where one was picked; reloaded with the statuses */
  workoutReadiness: Map<number, number>;
  /** eventId → effort (RPE) 1–10, only where one was picked; reloaded with the statuses */
  workoutRpe: Map<number, number>;
  /** eventIds whose workout had a pause of an hour or more; reloaded with the statuses */
  workoutSplit: Set<number>;
  reloadWorkoutStatus: () => Promise<void>;
};

const Context = createContext<ContextType | undefined>(undefined);

export const EventProvider = ({ children }: { children: ReactNode }) => {
  const [events, setEvents] = useState<Map<string, SelectEvent[]>>(new Map());
  const [presets, setPresets] = useState<SelectPreset[]>([]);
  const [dataVersion, setDataVersion] = useState(0);
  const [workoutStatus, setWorkoutStatus] = useState<Map<number, string>>(new Map());
  const [workoutReadiness, setWorkoutReadiness] = useState<Map<number, number>>(new Map());
  const [workoutRpe, setWorkoutRpe] = useState<Map<number, number>>(new Map());
  const [workoutSplit, setWorkoutSplit] = useState<Set<number>>(new Set());
  // Every start, finish and discard reloads the statuses, so the 6-hour reminder follows here too,
  // and a planned day's light version offer goes once its workout is started (or comes back)
  const reloadWorkoutStatus = async () => {
    const { status, readiness, rpe, split } = await loadWorkoutStatuses();
    setWorkoutStatus(status);
    setWorkoutReadiness(readiness);
    setWorkoutRpe(rpe);
    setWorkoutSplit(split);
    syncUnfinishedReminder();
    rescheduleLightOffers();
    rescheduleNextWorkoutNudge();
  };

  const reloadEvents = () => {
    // A day planned or cleared changes which days are free
    rescheduleNextWorkoutNudge();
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
        workoutReadiness,
        workoutRpe,
        workoutSplit,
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
