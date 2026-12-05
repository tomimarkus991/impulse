import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, TextInput, TextInputInstance, View } from "react-native";
import type { LoadStyle, SelectEquipment } from "../../db/types";
import { loadCaption, loadNumber, LOAD_STEPS } from "../../workout/loadCard";
import type { Load } from "../../workout/setBlocks";
import { EditPen, KgSlider, PlateStack } from "../templates/KgPicker";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { toNumber } from "../ui/Field";
import { RollingNumber } from "../ui/RollingNumber";
import { StepButton } from "../ui/StepButton";
import { StepChips } from "../ui/StepChips";
import { useKeyboardHide } from "../ui/useKeyboardHide";
import { BandChips } from "./LoadPanel";

const KG_COLOR = "#64D2FF";

const NUMBER_STYLE = {
  fontSize: 39,
  lineHeight: 46,
  fontFamily: "Rubik-ExtraBold",
  fontVariant: ["tabular-nums" as const],
};

/**
 * A side's starting load under the big reps: the kg at 70% of the reps size with its own − / +,
 * and on bodyweight exercises the band chips right below. Tapping the number turns it into the
 * input, so an exact weight is typed in place, next to the same − / +. Under it, the step − / +
 * use (0.5, 1 or 2 kg), remembered per exercise. Above it the plates it takes (for show), below
 * it a slider for big jumps.
 */
export const LoadCard = ({
  value,
  loadStyle,
  onBar,
  bands,
  step,
  onStep,
  onStepSize,
  onChange,
  onAddBands,
}: {
  value: Load;
  loadStyle: LoadStyle;
  /** A barbell exercise: the plates leave out the bar (see usesBar) */
  onBar: boolean;
  bands: SelectEquipment[];
  step: number;
  onStep: (dir: 1 | -1) => void;
  onStepSize: (step: number) => void;
  onChange: (load: Load) => void;
  onAddBands: () => void;
}) => {
  const empty = !value.loadKg;
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState(value.loadKg?.toString() ?? "");
  const input = useRef<TextInputInstance>(null);
  // Follows − / + while typing; "12." still matches 12, so the dot isn't wiped mid-typing
  useEffect(() => {
    if ((toNumber(text) || null) !== value.loadKg) setText(value.loadKg?.toString() ?? "");
  }, [value.loadKg]);

  // Closing the keyboard with the back gesture keeps the field focused; it's done typing too
  useKeyboardHide(typing, () => {
    input.current?.blur();
    setTyping(false);
  });

  const startTyping = () => {
    setText(value.loadKg?.toString() ?? "");
    setTyping(true);
  };

  return (
    <View className="gap-3 p-3 rounded-[16px] bg-[#262625]">
      <PlateStack kg={value.loadKg} onBar={onBar} scale={0.7} />
      <View className="flex-row items-center justify-between">
        <StepButton icon="remove" label={`${step} kg less`} size={44} onStep={() => onStep(-1)} />
        {/* Only the number, caption and pen open typing: the gap beside them belongs to − and +,
            so a slightly-off tap on − doesn't open the keyboard */}
        <View className="items-center flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Type the weight"
            onPress={() => (typing ? input.current?.focus() : startTyping())}
            className="items-center"
          >
            <View className="flex-row items-baseline gap-1">
              {typing ? (
                <>
                  {loadStyle === "bodyweight" && <P style={[NUMBER_STYLE, { color: "#fff" }]}>+</P>}
                  <TextInput
                    ref={input}
                    accessibilityLabel={loadStyle === "bodyweight" ? "Added kg" : "Weight kg"}
                    autoFocus
                    selectTextOnFocus
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    placeholder="0"
                    placeholderTextColor="#6b6b6e"
                    value={text}
                    onChangeText={t => {
                      setText(t);
                      onChange({ ...value, loadKg: toNumber(t) || null });
                    }}
                    onBlur={() => setTyping(false)}
                    onSubmitEditing={() => setTyping(false)}
                    // Underlined while typing, so it reads as a field and not the plain number
                    style={[
                      inputTextStyle,
                      NUMBER_STYLE,
                      {
                        color: "#fff",
                        minWidth: 56,
                        textAlign: "center",
                        paddingVertical: 0,
                        borderBottomWidth: 2,
                        borderBottomColor: KG_COLOR,
                      },
                    ]}
                  />
                </>
              ) : (
                <RollingNumber value={loadNumber(value, loadStyle)} distance={14}>
                  {v => <P style={[NUMBER_STYLE, { color: empty ? "#6b6b6e" : "#fff" }]}>{v}</P>}
                </RollingNumber>
              )}
              <P className="text-lg text-[#a1a1a6]" fontFamily="Rubik-SemiBold">
                kg
              </P>
            </View>
            <View className="flex-row items-center gap-1">
              <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: KG_COLOR }}>
                {typing ? "type the kg" : loadCaption(value, loadStyle)}
              </P>
              {!typing && <EditPen />}
            </View>
          </Pressable>
        </View>
        <StepButton icon="add" label={`${step} kg more`} size={44} onStep={() => onStep(1)} />
      </View>
      <KgSlider
        kg={value.loadKg}
        style={loadStyle}
        color={KG_COLOR}
        onSlide={loadKg => {
          Haptics.selectionAsync().catch(() => {});
          onChange({ ...value, loadKg });
        }}
      />
      <StepChips
        steps={LOAD_STEPS}
        value={step}
        label={n => `${n} kg`}
        color={KG_COLOR}
        onChange={onStepSize}
      />
      {/* Bands go on any exercise: assisting a pull-up, or adding resistance to a squat */}
      <BandChips bands={bands} value={value} onChange={onChange} onAddBands={onAddBands} />
    </View>
  );
};
