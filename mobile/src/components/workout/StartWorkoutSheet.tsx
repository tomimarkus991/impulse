import React, { useEffect, useState } from "react";
import { loadStartDefaults } from "../../db/workoutSession";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Field, toNumber } from "../ui/Field";
import { Sheet } from "../ui/Sheet";

export const StartWorkoutSheet = ({
  presetId,
  title,
  visible,
  onClose,
  onStart,
}: {
  presetId: number;
  title: string;
  visible: boolean;
  onClose: () => void;
  onStart: (values: {
    bodyweightKg: number | null;
    programLabel: string | null;
  }) => void | Promise<void>;
}) => {
  const [bodyweight, setBodyweight] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setBusy(false);
    loadStartDefaults(presetId).then(d => {
      setBodyweight(d.bodyweightKg?.toString() ?? "");
      setLabel(d.programLabel ?? "");
    });
  }, [visible, presetId]);

  return (
    <Sheet visible={visible} onClose={onClose} locked={busy}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        Start {title}
      </P>
      <Field
        label="Bodyweight kg"
        keyboardType="decimal-pad"
        value={bodyweight}
        onChangeText={setBodyweight}
        placeholder="e.g. 80"
      />
      <Field
        label="Program (optional)"
        value={label}
        onChangeText={setLabel}
        placeholder="e.g. Simon phase 3 wk 1"
      />
      <RealButton
        title="Start workout"
        disabled={busy}
        onPress={async () => {
          setBusy(true); // a double tap would insert a second workout for the same event
          try {
            await onStart({
              bodyweightKg: toNumber(bodyweight),
              programLabel: label.trim() || null,
            });
          } catch (e) {
            setBusy(false); // the sheet is locked while busy; a failed start must not trap it open
            throw e;
          }
        }}
      />
    </Sheet>
  );
};
