import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import {
  deleteWeighIn,
  loadLatestWeighIn,
  loadSessions,
  saveWeighIn,
  updateWeighIn,
} from "../../db/measurements";
import { changeSince, dayAndTime, dueLabel, lastMeasured } from "../../measure/display";
import { measureDue } from "../../measure/rules";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { KgField } from "./KgField";

/**
 * The quick weigh-in (spec 8 §3.2): one kg field prefilled with the latest weigh-in, and Save.
 * Given an `id`, it edits that weigh-in instead (history, §3.8) and can delete it.
 */
export const WeighInSheet = ({
  onClose,
  id,
  initialKg,
  at,
}: {
  onClose: () => void;
  /** The weigh-in to edit; without it the sheet logs a new one */
  id?: string;
  initialKg?: number;
  /** When the edited weigh-in was taken, for the overline */
  at?: string;
}) => {
  const now = useMemo(() => new Date(), []);
  const latest = useMemo(() => (id ? null : loadLatestWeighIn()), [id]);
  const sessions = useMemo(() => (id ? [] : loadSessions()), [id]);
  const lastCalm = sessions.find(s => !s.pumped);
  const due = !!lastCalm && measureDue(sessions, now);
  const [kg, setKg] = useState<number | null>(initialKg ?? latest?.kg ?? null);

  const save = () => {
    if (kg == null) return;
    if (id) updateWeighIn(id, kg);
    else saveWeighIn(kg);
    onClose();
  };

  const askDelete = () => {
    if (!id) return;
    Alert.alert("Delete this weigh-in?", "It can't be brought back.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteWeighIn(id);
          onClose();
        },
      },
    ]);
  };

  return (
    <Sheet visible onClose={onClose}>
      <View className="gap-1">
        <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">
          {`Weigh-in · ${dayAndTime(at ?? now, now)}`}
        </P>
        <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
          {id ? "Edit weight" : "Your weight"}
        </P>
        {!id && (
          <P className="text-[15px] text-[#a1a1a6]">
            Morning, before eating, as little on as you can. Workout weight stays separate.
          </P>
        )}
      </View>
      <KgField value={kg} onChange={setKg} />
      {latest && kg != null && (
        <P className="text-center text-[15px] text-[#a1a1a6]">{changeSince(kg, latest, now)}</P>
      )}
      <RealButton title={id ? "Save" : "Save weight"} disabled={kg == null} onPress={save} />
      {!id && (
        <>
          <P className="text-center text-[13px] text-[#8e8e93]">or</P>
          <RealButton
            variant="neutral"
            title="Measure body"
            onPress={() => {
              onClose();
              router.push("/measure");
            }}
          />
          {due && lastCalm ? (
            <P
              className="text-center text-[13px]"
              style={{ color: "#0A84FF" }}
              fontFamily="Rubik-Medium"
            >
              {dueLabel(lastCalm.at, now)}
            </P>
          ) : (
            sessions[0] && (
              <P className="text-center text-[13px] text-[#8e8e93]">
                {lastMeasured(sessions[0].at)}
              </P>
            )
          )}
        </>
      )}
      {id && <RealButton variant="danger" title="Delete" onPress={askDelete} />}
    </Sheet>
  );
};
