import React from "react";
import { View } from "react-native";
import { P } from "../P";
import { Sheet } from "./Sheet";

/** A yes-or-no question in the app's own sheet rather than a system dialog; buttons go below. */
export const AskSheet = ({
  title,
  body,
  onCancel,
  children,
}: {
  title: string;
  body: string;
  onCancel: () => void;
  children: React.ReactNode;
}) => (
  <Sheet visible onClose={onCancel}>
    <View className="gap-1">
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        {title}
      </P>
      <P className="text-[15px] text-[#a1a1a6]">{body}</P>
    </View>
    {children}
  </Sheet>
);
