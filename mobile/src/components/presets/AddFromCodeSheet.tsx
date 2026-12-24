import { router } from "expo-router";
import React, { useState } from "react";
import { View } from "react-native";
import { codeFromInput } from "../../share/receive";
import { P } from "../P";
import { Field } from "../ui/Field";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

/** Add from code: for when tapping a share link didn't open the app. Takes a link or the code. */
export const AddFromCodeSheet = ({ onClose }: { onClose: () => void }) => {
  const [text, setText] = useState("");
  const code = codeFromInput(text);
  const show = () => {
    if (!code) return;
    onClose();
    router.push(`/share/${code}`);
  };

  return (
    <Sheet visible onClose={onClose}>
      <View className="gap-1">
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          Add from code
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          Paste the link or type the code from the message.
        </P>
      </View>
      <Field
        value={text}
        onChangeText={setText}
        onClear={() => setText("")}
        placeholder="k7mq 2xh9 ptwe"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        returnKeyType="go"
        onSubmitEditing={show}
        accessibilityLabel="Share link or code"
      />
      <RealButton title="Show workout" onPress={show} disabled={!code} />
    </Sheet>
  );
};
