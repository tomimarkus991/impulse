import React, { useState } from "react";
import { Alert, View } from "react-native";
import { trainedAgo } from "../../measure/flow";
import { scheduleMeasureReminder } from "../../notifications/measureReminder";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { StepBody } from "./StepBody";

/**
 * Step 2: a workout in the last 24 h swells the muscles, so the main button puts the measuring off
 * to tomorrow morning. "Measure anyway" goes on, and the session is flagged pumped.
 */
export const PumpStep = ({
  pump,
  onNext,
  onMeasureAnyway,
  onClose,
}: {
  pump: { pumped: boolean; hours: number | null };
  onNext: () => void;
  onMeasureAnyway: () => void;
  /** Leaves the flow once the reminder is set */
  onClose: () => void;
}) => {
  const [busy, setBusy] = useState(false);

  if (!pump.pumped) {
    return (
      <StepBody buttons={<RealButton title="Next" onPress={onNext} />}>
        <View className="items-center gap-3 pt-10">
          <Icon name="bicep" size={64} />
          <P className="text-xl text-center" fontFamily="Rubik-SemiBold">
            {pump.hours == null ? "No workouts yet" : `Last workout: ${trainedAgo(pump.hours)}`}
          </P>
          <P className="text-[15px] text-center text-[#a1a1a6]">
            Over a day since training, so muscles measure true.
          </P>
        </View>
      </StepBody>
    );
  }

  const remind = async () => {
    setBusy(true);
    try {
      if ((await scheduleMeasureReminder()) === "denied") {
        Alert.alert("Notifications are off, so no reminder was set");
      }
    } catch (e) {
      Alert.alert("No reminder was set", e instanceof Error ? e.message : String(e));
    }
    onClose();
  };

  return (
    <StepBody
      buttons={
        <>
          <RealButton title="Remind me tomorrow 08:00" disabled={busy} onPress={remind} />
          <RealButton title="Measure anyway" variant="neutral" onPress={onMeasureAnyway} />
        </>
      }
    >
      <View className="items-center pt-6">
        <Icon name="bicep" size={64} />
      </View>
      <View className="rounded-2xl p-4 gap-1.5 bg-[#3a2a0f] border border-[#6b4d14]">
        <P className="text-[17px]" fontFamily="Rubik-SemiBold" style={{ color: "#F5C542" }}>
          {`You trained ${trainedAgo(pump.hours ?? 0)}`}
        </P>
        <P className="text-[15px] text-[#E5E5E7]">
          Muscles still hold extra fluid, so they&apos;ll measure bigger than they are. It fades
          within about a day.
        </P>
      </View>
      <P className="text-[14px] text-[#8e8e93]">
        Measured anyway, the session is marked pumped and left out of change since last.
      </P>
    </StepBody>
  );
};
