import React, { useState } from "react";
import { TextInput, View } from "react-native";
import { ColorSwatches, inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { isRestPreset } from "../../utils/presets";
import { P } from "../P";
import { EmojiBox } from "./PresetEmoji";
import { RealButton } from "../ui/RealButton";

/**
 * A preset's emoji, name and colour with Save, as a draft until saved. The preset page's sheet
 * and the All presets menu both use it.
 */
export const PresetEditForm = ({
  title,
  emoji,
  color,
  onSave,
  onCancel,
}: {
  title: string;
  emoji: string | null;
  color: string;
  onSave: (title: string, color: string, emoji: string | null) => void;
  onCancel?: () => void;
}) => {
  const [draftTitle, setDraftTitle] = useState(title);
  const [draftColor, setDraftColor] = useState(color);
  const [draftEmoji, setDraftEmoji] = useState(emoji);
  // Rest keeps its name: the app finds it by title
  const nameLocked = isRestPreset({ title });
  const trimmed = draftTitle.trim();
  const save = () => trimmed && onSave(trimmed, draftColor, draftEmoji);

  return (
    <View className="gap-4">
      <P className="text-[22px]" fontFamily="Rubik-SemiBold">
        Edit preset
      </P>
      <View className="flex-row items-center gap-2.5">
        <EmojiBox emoji={draftEmoji} onChange={setDraftEmoji} />
        <TextInput
          accessibilityLabel="Preset name"
          value={draftTitle}
          onChangeText={setDraftTitle}
          editable={!nameLocked}
          onSubmitEditing={save}
          cursorColor="#fff"
          // Lighter than both the sheet and the menu card, so the field shows on either
          className="flex-1 h-[52px] px-4 rounded-[14px] text-lg text-white bg-[#3a3a39]"
          style={[inputTextStyle, { fontFamily: "Rubik-Medium", opacity: nameLocked ? 0.5 : 1 }]}
        />
      </View>
      {nameLocked && (
        <P className="-mt-2 text-[13px] text-[#a1a1a6]">
          Rest is built in, so only its colour changes.
        </P>
      )}
      <ColorSwatches selected={draftColor} onSelect={setDraftColor} />
      <RealButton
        title={trimmed ? "Save" : "Type a name"}
        color={draftColor}
        disabled={!trimmed}
        onPress={save}
      />
      {onCancel && <RealButton variant="neutral" title="Cancel" onPress={onCancel} />}
    </View>
  );
};
