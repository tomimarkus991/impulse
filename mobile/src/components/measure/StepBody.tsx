import React, { type ReactNode } from "react";
import { ScrollView, View } from "react-native";

/** A step's scrolling content above its bottom buttons, which stay put */
export const StepBody = ({ children, buttons }: { children: ReactNode; buttons: ReactNode }) => (
  <View className="flex-1">
    <ScrollView
      className="flex-1"
      contentContainerClassName="px-5 pt-2 pb-6 gap-4"
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
    <View className="px-5 pt-2 pb-3 gap-3">{buttons}</View>
  </View>
);
