import { format, isToday } from "date-fns";
import React, { useState } from "react";
import { FieldRow } from "../progress/LogResultSheet";
import { DayCalendar } from "./DayCalendar";

/**
 * A "Date · Today ›" row that opens a calendar under it; today or earlier only. Picking a day
 * closes it; moving to another month picks that month's 1st and keeps it open.
 */
export const DateField = ({
  value,
  onChange,
  minYear,
}: {
  value: Date;
  onChange: (d: Date) => void;
  /** The oldest year the calendar's year jump offers, when data goes back further than usual */
  minYear?: number;
}) => {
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
          minYear={minYear}
          onMonth={onChange}
          onPick={d => {
            setOpen(false);
            onChange(d);
          }}
        />
      )}
    </>
  );
};
