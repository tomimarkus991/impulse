import React from "react";
import { Pressable, View } from "react-native";
import { SITES, type SiteKey } from "../../measure/sites";
import { setSelectedSites } from "../../settings/measureSettings";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { DateField } from "../ui/DateField";
import { RealButton } from "../ui/RealButton";
import { MeasureFigure } from "./MeasureFigure";
import { StepBody } from "./StepBody";

const Box = ({ on }: { on: boolean }) => (
  <View
    className="size-5 rounded-md items-center justify-center"
    style={on ? { backgroundColor: "#0A84FF" } : { borderWidth: 2, borderColor: "#5a5a59" }}
  >
    {on && <Icon name="check" size={14} color="#ffffff" />}
  </View>
);

/** Step 1: the spots to measure, on the figure or in the list. The choice is kept for next time. */
export const PickStep = ({
  day,
  onDay,
  picked,
  onToggle,
  onNext,
}: {
  /** The day measured: today, or a past day to add an old measurement */
  day: Date;
  onDay: (d: Date) => void;
  picked: SiteKey[];
  onToggle: (k: SiteKey) => void;
  onNext: () => void;
}) => {
  const n = picked.length;
  const next = () => {
    setSelectedSites(picked);
    onNext();
  };
  return (
    <StepBody
      buttons={
        <RealButton
          title={`Next · ${n} ${n === 1 ? "spot" : "spots"}`}
          disabled={n === 0}
          onPress={next}
        />
      }
    >
      <DateField value={day} onChange={onDay} />
      <View className="flex-row items-center gap-3">
        <MeasureFigure mode="pick" height={260} picked={picked} onToggle={onToggle} />
        <View className="flex-1">
          {SITES.map(s => {
            const on = picked.includes(s.key);
            return (
              <Pressable
                key={s.key}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => onToggle(s.key)}
                className="flex-row items-center gap-2.5 py-2 active:opacity-60"
              >
                <Box on={on} />
                <P className="flex-1 text-[15px]" numberOfLines={1}>
                  {s.label}
                </P>
              </Pressable>
            );
          })}
        </View>
      </View>
      <P className="text-[14px] text-[#8e8e93]">
        Tap a spot on the body or in the list. The same spots are ticked next time.
      </P>
    </StepBody>
  );
};
