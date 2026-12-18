import React, { useState } from "react";
import { TextInput, View } from "react-native";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

/**
 * A name to type, for a group (New group, Save as group, Rename). The content of a Sheet: the
 * caller owns the Sheet, so it decides when it shows and what closing it does.
 */
export const NameSheet = ({
  title,
  subtitle,
  initial,
  button,
  onSave,
}: {
  title: string;
  /** One line under the title, e.g. the rows and their section */
  subtitle: string;
  initial: string;
  button: string;
  onSave: (name: string) => void;
}) => {
  const [draft, setDraft] = useState(initial);
  const trimmed = draft.trim();
  const save = () => trimmed && onSave(trimmed);

  return (
    <View className="gap-4">
      <View className="gap-1">
        <P className="text-[22px]" fontFamily="Rubik-SemiBold">
          {title}
        </P>
        {subtitle ? (
          <P className="text-[15px] text-[#a1a1a6]" numberOfLines={1}>
            {subtitle}
          </P>
        ) : null}
      </View>
      <TextInput
        accessibilityLabel="Name"
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={save}
        autoFocus
        placeholder="e.g. Physio"
        placeholderTextColor="#8e8e93"
        cursorColor="#fff"
        // Lighter than the sheet, like the preset name field
        className="h-[52px] px-4 rounded-[14px] text-lg text-white bg-[#3a3a39]"
        style={[inputTextStyle, { fontFamily: "Rubik-Medium" }]}
      />
      <RealButton title={button} disabled={!trimmed} onPress={save} />
    </View>
  );
};
