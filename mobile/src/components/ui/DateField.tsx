import DateTimePicker from "@react-native-community/datetimepicker";
import { format, isToday } from "date-fns";
import React, { useState } from "react";
import { Platform } from "react-native";
import { FieldRow } from "../progress/LogResultSheet";

/** A "Date · Today ›" row that opens the date picker; today or earlier only. */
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
        <DateTimePicker
          value={value}
          mode="date"
          maximumDate={new Date()}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          themeVariant="dark"
          onChange={(event, picked) => {
            if (Platform.OS === "android") setOpen(false);
            if (event.type === "set" && picked) onChange(picked);
          }}
        />
      )}
    </>
  );
};
