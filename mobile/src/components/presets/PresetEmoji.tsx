import React from "react";
import { Pressable, Text, TextInput, TextProps, View } from "react-native";
import { emojiOnOwnLine, lastEmoji, withEmoji } from "../../utils/presetEmoji";
import { P } from "../P";
import { Icon } from "../ui/Icon";

/**
 * The emoji box left of a preset's name field. It is a plain text field: tapping it opens the
 * keyboard, whose emoji tab the user picks from (apps can't open that tab themselves). Only the
 * last emoji typed is kept; the ✕ clears it.
 */
export const EmojiBox = ({
  emoji,
  onChange,
}: {
  emoji: string | null;
  onChange: (emoji: string | null) => void;
}) => (
  <View>
    <TextInput
      accessibilityLabel={emoji ? `Preset emoji ${emoji}` : "Add an emoji"}
      accessibilityHint="Opens the keyboard: pick one from its emoji tab"
      value={emoji ?? ""}
      onChangeText={text => onChange(lastEmoji(text))}
      autoCorrect={false}
      caretHidden
      contextMenuHidden
      className="size-12 rounded-[14px] bg-[#2c2c2b] text-center text-2xl"
      style={{
        textAlignVertical: "center",
        includeFontPadding: false,
        padding: 0,
        borderWidth: emoji ? 0 : 1.5,
        borderStyle: "dashed",
        borderColor: "#636366",
      }}
    />
    {emoji && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove emoji"
        onPress={() => onChange(null)}
        hitSlop={8}
        className="absolute -top-1.5 -right-1.5 items-center justify-center size-5 rounded-[6px] bg-[#636366]"
      >
        <Icon name="close" size={12} color="#fff" />
      </Pressable>
    )}
  </View>
);

type NameProps = TextProps &
  Pick<React.ComponentProps<typeof P>, "fontFamily"> & {
    title: string;
    emoji: string | null | undefined;
    /** Tight places (a calendar card, a slim bar) keep the emoji on the name's line */
    inline?: boolean;
    /** The emoji's size when it sits on its own line above a long name */
    emojiSize?: number;
  };

/**
 * A preset's name with its emoji: in front of a short name ("🦵 Legs"), on its own line above a
 * long one (emojiOnOwnLine). The title itself never changes.
 */
export const PresetName = ({
  title,
  emoji,
  inline = false,
  emojiSize = 22,
  ...text
}: NameProps) => {
  if (emoji && !inline && emojiOnOwnLine(title))
    return (
      <View>
        <Text
          importantForAccessibility="no"
          accessibilityElementsHidden
          style={{ fontSize: emojiSize, lineHeight: Math.round(emojiSize * 1.25) }}
        >
          {emoji}
        </Text>
        <P {...text}>{title}</P>
      </View>
    );
  return <P {...text}>{withEmoji(title, emoji)}</P>;
};
