import { format, isToday } from "date-fns";
import React, { useState } from "react";
import { FieldRow } from "../progress/LogResultSheet";
import { DayCalendar } from "./DayCalendar";

/** A "Date · Today ›" row that opens a calendar under it; today or earlier only. */
export const DateField = ({ value, onChange }: { value: Date; onChange: (d: Date) => void }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FieldRow
        label="Date"
        value={isToday(value) ? "Today" : format(value, "d MMM yyyy")}
        onPress={() => setOpen(o => !o)}
      />
      {open && (
        <DayCalendar
          value={value}
          onPick={d => {
            setOpen(false);
            onChange(d);
          }}
        />
      )}
    </>
  );
};
