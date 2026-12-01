import React, { useEffect, useState } from "react";
import { Pressable } from "react-native";
import { loadStartDefaults } from "../../db/workoutSession";
import { P } from "../P";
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
    <Sheet visible={visible} onClose={onClose}>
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
      <Pressable
        disabled={busy}
        onPress={async () => {
          setBusy(true); // a double tap would insert a second workout for the same event
          await onStart({ bodyweightKg: toNumber(bodyweight), programLabel: label.trim() || null });
        }}
        className="items-center justify-center h-[52px] rounded-[14px] bg-primary"
      >
        <P className="text-base text-white" fontFamily="Rubik-SemiBold">
          Start workout
        </P>
      </Pressable>
    </Sheet>
  );
};
