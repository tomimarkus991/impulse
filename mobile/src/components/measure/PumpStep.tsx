import React, { useState } from "react";
import { Alert, View } from "react-native";
import { trainedAgo } from "../../measure/flow";
import { PUMP_HOURS } from "../../measure/rules";
import { scheduleMeasureReminder } from "../../notifications/measureReminder";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { StepBody } from "./StepBody";

const AMBER = "#F5C542";
const GREEN = "#30D158";
const NOW_LABEL = 40;

/**
 * A bar from the workout to "settled" at 24 h, with a marker where you are now. Full and green
 * once the muscles have settled.
 */
const Timeline = ({ hours }: { hours: number }) => {
  const settled = hours >= PUMP_HOURS;
  const pct = Math.min(hours / PUMP_HOURS, 1) * 100;
  return (
    <View
      className="w-full gap-1.5 pt-1"
      accessible
      accessibilityLabel={
        settled
          ? "Settled: over a day since training"
          : `${Math.round(PUMP_HOURS - hours)} hours until settled`
      }
    >
      <View className="h-2 rounded-full bg-[#2c2c2b]">
        <View
          className="absolute left-0 top-0 bottom-0 rounded-full"
          style={{ width: `${pct}%`, backgroundColor: settled ? GREEN : AMBER }}
        />
        {!settled && (
          <View
            className="absolute -top-[5px] h-[18px] w-1 -ml-0.5 rounded-full bg-white"
            style={{ left: `${pct}%` }}
          />
        )}
      </View>
      <View className="h-4 flex-row justify-between">
        {/* The labels make room for "now" when it comes near either end */}
        <P className="text-[13px] text-[#8e8e93]">{settled || pct > 25 ? "Workout" : ""}</P>
        {!settled && (
          <P
            className="absolute text-[13px] text-white text-center"
            fontFamily="Rubik-SemiBold"
            style={{ left: `${pct}%`, width: NOW_LABEL, marginLeft: -NOW_LABEL / 2 }}
          >
            now
          </P>
        )}
        <P className="text-[13px] text-[#8e8e93]">
          {settled || pct < 60 ? `Settled · ${PUMP_HOURS} h` : ""}
        </P>
      </View>
    </View>
  );
};

const Story = ({ children }: { children: string }) => (
  <View className="w-full rounded-2xl bg-[#222221] p-4">
    <P className="text-[15px] text-[#E5E5E7] leading-[21px]">{children}</P>
  </View>
);

/**
 * Step 2: a workout in the last 24 h swells the muscles, so the main button puts the measuring off
 * to tomorrow morning. "Measure anyway" goes on, and the session is flagged pumped. The timeline
 * shows where you are between the workout and settled.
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
        <View className="items-center gap-3 pt-8">
          <Icon name="sinceWorkout" size={64} />
          {pump.hours == null ? (
            <>
              <P className="text-xl text-center" fontFamily="Rubik-SemiBold">
                No workouts yet
              </P>
              <Story>Nothing to settle, so muscles measure true.</Story>
            </>
          ) : (
            <>
              <P className="text-xl text-center" fontFamily="Rubik-SemiBold">
                Muscles have settled
              </P>
              <P className="text-[15px] text-center text-[#a1a1a6]">
                {"You trained "}
                <P className="text-[15px]" fontFamily="Rubik-SemiBold" style={{ color: GREEN }}>
                  {trainedAgo(pump.hours)}
                </P>
              </P>
              <Timeline hours={pump.hours} />
              <Story>Over a day since training, so the tape reads true.</Story>
            </>
          )}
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

  const hours = pump.hours ?? 0;
  return (
    <StepBody
      buttons={
        <>
          <RealButton title="Remind me tomorrow 08:00" disabled={busy} onPress={remind} />
          <RealButton title="Measure anyway" variant="neutral" onPress={onMeasureAnyway} />
        </>
      }
    >
      <View className="items-center gap-3 pt-8">
        <Icon name="sinceWorkout" size={64} />
        <P className="text-xl text-center" fontFamily="Rubik-SemiBold">
          Still pumped
        </P>
        <P className="text-[15px] text-center text-[#a1a1a6]">
          {"You trained "}
          <P className="text-[15px]" fontFamily="Rubik-SemiBold" style={{ color: AMBER }}>
            {trainedAgo(hours)}
          </P>
        </P>
        <Timeline hours={hours} />
        <Story>
          Training pulls fluid into the muscles, so they measure bigger for about a day.
        </Story>
      </View>
      <P className="text-[14px] text-[#8e8e93]">
        Measured anyway, the session is marked pumped and left out of change since last.
      </P>
    </StepBody>
  );
};
