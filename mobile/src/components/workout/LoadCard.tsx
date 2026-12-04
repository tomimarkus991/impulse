import React from "react";
import { Pressable, View } from "react-native";
import type { LoadStyle, SelectEquipment } from "../../db/types";
import { loadCaption, loadNumber, LOAD_STEP_KG } from "../../workout/loadCard";
import type { Load } from "../../workout/setBlocks";
import { P } from "../P";
import { RollingNumber } from "../ui/RollingNumber";
import { StepButton } from "../ui/StepButton";
import { BandChips } from "./LoadPanel";

const KG_COLOR = "#64D2FF";

/**
 * A side's starting load under the big reps: the kg at 70% of the reps size with its own − / +,
 * and on bodyweight exercises the band chips right below. Tapping the number opens the load
 * panel for typing an exact weight.
 */
export const LoadCard = ({
  value,
  loadStyle,
  bands,
  editing,
  onStep,
  onChange,
  onEdit,
  onAddBands,
}: {
  value: Load;
  loadStyle: LoadStyle;
  bands: SelectEquipment[];
  editing: boolean;
  onStep: (dir: 1 | -1) => void;
  onChange: (load: Load) => void;
  onEdit: () => void;
  onAddBands: () => void;
}) => {
  const empty = !value.loadKg;
  return (
    <View className="gap-3 p-3 rounded-[16px] bg-[#262625]">
      <View className="flex-row items-center justify-between">
        <StepButton
          icon="remove"
          label={`${LOAD_STEP_KG} kg less`}
          size={44}
          onStep={() => onStep(-1)}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Type the weight"
          accessibilityState={{ expanded: editing }}
          onPress={onEdit}
          hitSlop={6}
          className="items-center flex-1"
        >
          <View className="flex-row items-baseline gap-1">
            <RollingNumber value={loadNumber(value, loadStyle)} distance={14}>
              {v => (
                <P
                  className="text-[39px] leading-[46px]"
                  fontFamily="Rubik-ExtraBold"
                  style={{ fontVariant: ["tabular-nums"], color: empty ? "#6b6b6e" : "#fff" }}
                >
                  {v}
                </P>
              )}
            </RollingNumber>
            <P className="text-lg text-[#a1a1a6]" fontFamily="Rubik-SemiBold">
              kg
            </P>
          </View>
          <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: KG_COLOR }}>
            {loadCaption(value, loadStyle)} ✎
          </P>
        </Pressable>
        <StepButton
          icon="add"
          label={`${LOAD_STEP_KG} kg more`}
          size={44}
          onStep={() => onStep(1)}
        />
      </View>
      {/* Bands go on any exercise: assisting a pull-up, or adding resistance to a squat */}
      <BandChips bands={bands} value={value} onChange={onChange} onAddBands={onAddBands} />
    </View>
  );
};
