import React, { useState } from "react";
import { TextInput, View } from "react-native";
import Sortable from "react-native-sortables";
import { newId } from "../../db/ids";
import {
  validSetting,
  type ExerciseSetting,
  type ListSetting,
  type NumberSetting,
} from "../../workout/settings";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { Field } from "../ui/Field";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { SlidingTabs } from "../ui/SlidingTabs";

type Props = {
  /** null adds a new one */
  setting: ExerciseSetting | null;
  onDone: (setting: ExerciseSetting) => void;
  /** Absent while adding */
  onRemove?: () => void;
  onClose: () => void;
};

type Option = ListSetting["options"][number];

const newOption = (): Option => ({ id: newId(), name: "" });

/** A step typed with a comma (a decimal keyboard in some languages) reads as a point */
const parseStep = (text: string) => (text.trim() ? Number(text.replace(",", ".")) : NaN);

/** One option of a list: dragged by its arrows, renamed in place, or taken out */
const OptionRow = ({
  option,
  index,
  last,
  onRename,
  onRemove,
}: {
  option: Option;
  index: number;
  last: boolean;
  onRename: (name: string) => void;
  onRemove: () => void;
}) => {
  const label = option.name.trim() || `step ${index + 1}`;
  return (
    <View className="h-[52px] flex-row items-center gap-1 rounded-[14px] bg-[#262625] pl-1 pr-1">
      <Sortable.Handle>
        <View
          accessible
          accessibilityLabel={`Move ${label}, hold and drag`}
          className="h-11 w-10 items-center justify-center"
        >
          <Icon name="reorder" size={20} />
        </View>
      </Sortable.Handle>
      <TextInput
        accessibilityLabel={`Step ${index + 1} name`}
        value={option.name}
        onChangeText={onRename}
        placeholder={index === 0 ? "Easiest, e.g. Bench" : `Step ${index + 1}`}
        placeholderTextColor="#8e8e93"
        cursorColor="#fff"
        className="h-full flex-1 text-base text-white"
        style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
      />
      {last && <P className="text-[12px] uppercase tracking-wider text-[#a1a1a6]">hardest</P>}
      <Sortable.Touchable onTap={onRemove}>
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
          className="h-11 w-10 items-center justify-center"
        >
          <Icon name="close" size={16} color="#a1a1a6" />
        </View>
      </Sortable.Touchable>
    </View>
  );
};

/** Adds or edits one exercise setting, over the exercise form (spec 26, "Setting up") */
export const SettingSheet = ({ setting, onDone, onRemove, onClose }: Props) => {
  const adding = setting === null;
  // Made once and kept: old sets find their values by it
  const [id] = useState(() => setting?.id ?? newId());
  // A saved setting keeps its type; only a new one has the Number / List switch
  const [type, setType] = useState<ExerciseSetting["type"]>(setting?.type ?? "number");
  const [name, setName] = useState(setting?.name ?? "");
  const num = setting?.type === "number" ? setting : null;
  const [unit, setUnit] = useState(num?.unit ?? "");
  const [stepText, setStepText] = useState(num ? String(num.step) : "1");
  const [harder, setHarder] = useState<NumberSetting["harder"]>(num?.harder ?? "higher");
  const [options, setOptions] = useState<Option[]>(
    setting?.type === "list" ? setting.options : [newOption(), newOption()]
  );
  // A drag on an option must not also pull the sheet down
  const [dragging, setDragging] = useState(false);

  const draft: ExerciseSetting =
    type === "number"
      ? { id, name: name.trim(), type, unit: unit.trim(), step: parseStep(stepText), harder }
      : { id, name: name.trim(), type, options: options.map(o => ({ ...o, name: o.name.trim() })) };

  const rename = (optionId: string, next: string) =>
    setOptions(list => list.map(o => (o.id === optionId ? { ...o, name: next } : o)));

  return (
    <Sheet visible onClose={onClose} locked={dragging}>
      <P className="text-2xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
        {adding ? "New setting" : "Edit setting"}
      </P>
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder={type === "number" ? "e.g. Notch" : "e.g. Feet"}
      />
      {adding && (
        <SlidingTabs
          tone="primary"
          options={[
            { value: "number", label: "Number" },
            { value: "list", label: "List" },
          ]}
          value={type}
          onChange={setType}
        />
      )}
      {type === "number" ? (
        <>
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Field label="Unit" value={unit} onChangeText={setUnit} placeholder="e.g. notch" />
            </View>
            <View className="w-[110px]">
              <Field
                label="Step"
                value={stepText}
                onChangeText={setStepText}
                keyboardType="decimal-pad"
                placeholder="1"
              />
            </View>
          </View>
          <SlidingTabs
            tone="primary"
            options={[
              { value: "higher", label: "Higher is harder" },
              { value: "lower", label: "Lower is harder" },
            ]}
            value={harder}
            onChange={setHarder}
          />
        </>
      ) : (
        <View className="gap-2">
          <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">
            Steps, easiest first
          </P>
          <Sortable.Grid
            columns={1}
            rowGap={8}
            customHandle
            data={options}
            keyExtractor={o => o.id}
            onDragStart={() => setDragging(true)}
            onDragEnd={({ data }) => {
              setDragging(false);
              setOptions(data);
            }}
            renderItem={({ item, index }) => (
              <OptionRow
                option={item}
                index={index}
                last={index === options.length - 1}
                onRename={next => rename(item.id, next)}
                onRemove={() => setOptions(list => list.filter(o => o.id !== item.id))}
              />
            )}
          />
          <RealButton
            variant="neutral"
            size="pill"
            icon="add"
            title="Add a step"
            onPress={() => setOptions(list => [...list, newOption()])}
          />
        </View>
      )}
      <RealButton title="Done" disabled={!validSetting(draft)} onPress={() => onDone(draft)} />
      {onRemove && (
        <RealButton variant="danger" icon="trash" title="Remove setting" onPress={onRemove} />
      )}
    </Sheet>
  );
};
