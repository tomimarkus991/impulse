import React, { useState } from "react";
import { TextInput, View } from "react-native";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

/**
 * A group's name with one Save button, as a sheet's content: Save as group in the routine editor,
 * New group and Rename on the Groups screen. Draft until saved; the name is trimmed, and Save
 * waits for one. Key it per open so `initial` starts it fresh.
 */
export const NameSheet = ({
  title,
  subtitle,
  initial,
  button,
  onSave,
  helper,
}: {
  title: string;
  /** One line under the title, e.g. the rows' names and their section */
  subtitle: string;
  initial: string;
  /** The button's label, e.g. "Save group" */
  button: string;
  onSave: (name: string) => void;
  /** A grey line under the field saying what the name stands for */
  helper?: string;
}) => {
  const [draft, setDraft] = useState(initial);
  const name = draft.trim();
  const save = () => name && onSave(name);

  return (
    <View className="gap-4">
      <View className="gap-1">
        <P className="text-[22px]" fontFamily="Rubik-SemiBold">
          {title}
        </P>
        <P className="text-[15px] text-[#a1a1a6]" numberOfLines={1}>
          {subtitle}
        </P>
      </View>
      <TextInput
        accessibilityLabel="Group name"
        placeholder="e.g. Physio"
        placeholderTextColor="#6b6b6e"
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={save}
        autoFocus
        cursorColor="#fff"
        // The same field as a preset's name (PresetEditForm)
        className="h-[52px] px-4 rounded-[14px] text-lg text-white bg-[#3a3a39]"
        style={[inputTextStyle, { fontFamily: "Rubik-Medium" }]}
      />
      {helper && <P className="-mt-2 text-[13px] text-[#a1a1a6]">{helper}</P>}
      <RealButton title={name ? button : "Type a name"} disabled={!name} onPress={save} />
    </View>
  );
};
